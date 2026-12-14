import logging
import os
from pathlib import Path
from typing import Any, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

app = FastAPI(title="Navbharat Shopify Storefront")
api_router = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)


def shopify_endpoint() -> str:
    domain = os.getenv("SHOPIFY_STORE_DOMAIN", "").strip().replace("https://", "").rstrip("/")
    if not domain:
        raise HTTPException(status_code=503, detail="Shopify store is not configured")
    if "." not in domain:
        domain = f"{domain}.myshopify.com"
    version = os.getenv("SHOPIFY_API_VERSION", "2026-10")
    return f"https://{domain}/api/{version}/graphql.json"


def shopify_graphql(query: str, variables: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    token = os.getenv("SHOPIFY_STOREFRONT_ACCESS_TOKEN", "").strip()
    if not token:
        raise HTTPException(status_code=503, detail="Shopify Storefront API is not configured")
    try:
        response = requests.post(
            shopify_endpoint(),
            json={"query": query, "variables": variables or {}},
            headers={"X-Shopify-Storefront-Access-Token": token, "Content-Type": "application/json"},
            timeout=20,
        )
        response.raise_for_status()
        payload = response.json()
    except requests.RequestException as exc:
        logger.exception("Shopify request failed")
        raise HTTPException(status_code=502, detail="Unable to reach Shopify right now") from exc
    if payload.get("errors"):
        logger.error("Shopify GraphQL errors: %s", payload["errors"])
        raise HTTPException(status_code=502, detail="Shopify could not complete that request")
    return payload.get("data", {})


def image_data(url: Optional[str], width: int = 600) -> Optional[str]:
    """Return the Shopify CDN URL, resized. Shopify serves these publicly and fast,
    so there is no need to download and base64-encode every image on each request."""
    if not url:
        return None
    joiner = "&" if "?" in url else "?"
    return f"{url}{joiner}width={width}"


def money(value: Optional[dict[str, str]]) -> Optional[dict[str, str]]:
    if not value:
        return None
    return {"amount": value.get("amount", "0"), "currencyCode": value.get("currencyCode", "INR")}


def compare_price(compare: Optional[dict[str, str]], price: Optional[dict[str, str]]) -> Optional[dict[str, str]]:
    """Shopify sends 0.0 when no compare-at price is set; only show a real, higher price."""
    try:
        if compare and float(compare.get("amount", 0)) > float((price or {}).get("amount", 0)):
            return money(compare)
    except (TypeError, ValueError):
        pass
    return None


def product_card(product: dict[str, Any]) -> dict[str, Any]:
    price_range = product.get("priceRange", {})
    compare_range = product.get("compareAtPriceRange", {})
    variants = product.get("variants", {}).get("nodes", [])
    featured = product.get("featuredImage") or {}
    return {
        "id": product.get("id"),
        "handle": product.get("handle"),
        "title": product.get("title", "Untitled book"),
        "vendor": product.get("vendor") or "Navbharat Sahitya Mandir",
        "description": product.get("description", ""),
        "productType": product.get("productType", "Books"),
        "tags": product.get("tags", []),
        "price": money(price_range.get("minVariantPrice")),
        "compareAtPrice": compare_price(compare_range.get("minVariantPrice"), price_range.get("minVariantPrice")),
        "availableForSale": any(item.get("availableForSale", False) for item in variants) if variants else True,
        "inventory": product.get("totalInventory"),
        "image": {"src": image_data(featured.get("url")), "alt": featured.get("altText") or product.get("title")},
        "variants": [
            {
                "id": item.get("id"),
                "title": item.get("title"),
                "price": money(item.get("price")),
                "availableForSale": item.get("availableForSale", True),
            }
            for item in variants
        ],
    }


PRODUCT_FIELDS = """
id handle title vendor description productType tags
featuredImage { url altText }
priceRange { minVariantPrice { amount currencyCode } }
compareAtPriceRange { minVariantPrice { amount currencyCode } }
variants(first: 20) { nodes { id title availableForSale price { amount currencyCode } } }
"""


@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


@api_router.get("/")
async def root():
    return {"message": "Navbharat Shopify storefront"}


BESTSELLERS_COLLECTION = os.getenv("BESTSELLERS_COLLECTION", "lifetime-best-sellers")


@api_router.get("/storefront/home")
def storefront_home():
    data = shopify_graphql(
        f"""query Home($first: Int!, $bestsellers: String!) {{
          products(first: $first, sortKey: CREATED_AT, reverse: true) {{ nodes {{ {PRODUCT_FIELDS} }} }}
          collections(first: 8, sortKey: UPDATED_AT, reverse: true) {{ nodes {{ id handle title description image {{ url altText }} }} }}
          bestsellers: collection(handle: $bestsellers) {{
            handle title products(first: 8, sortKey: COLLECTION_DEFAULT) {{ nodes {{ {PRODUCT_FIELDS} }} }}
          }}
        }}""",
        {"first": 8, "bestsellers": BESTSELLERS_COLLECTION},
    )
    products = [product_card(item) for item in data.get("products", {}).get("nodes", [])]
    best = data.get("bestsellers") or {}
    bestsellers = [product_card(item) for item in (best.get("products") or {}).get("nodes", [])]
    collections = [
        {
            "id": item.get("id"),
            "handle": item.get("handle"),
            "title": item.get("title"),
            "description": item.get("description", ""),
            "image": {"src": image_data((item.get("image") or {}).get("url")), "alt": item.get("title")},
        }
        for item in data.get("collections", {}).get("nodes", [])
    ]
    return {
        "products": products,
        "bestsellers": bestsellers,
        "bestsellersHandle": best.get("handle") or BESTSELLERS_COLLECTION,
        "collections": collections,
    }


# (sortKey, reverse) per sort option. Only "newest" is reversed (newest first);
# best-selling, price (low to high) and title (A to Z) use Shopify's natural order.
PRODUCT_SORTS = {"newest": ("CREATED_AT", True), "popular": ("BEST_SELLING", False), "price": ("PRICE", False), "title": ("TITLE", False)}
COLLECTION_SORTS = {"newest": ("CREATED", True), "popular": ("BEST_SELLING", False), "price": ("PRICE", False), "title": ("TITLE", False), "featured": ("COLLECTION_DEFAULT", False)}


@api_router.get("/storefront/products")
def storefront_products(
    search: str = Query(""),
    sort: str = Query("newest"),
    collection: str = Query(""),
    first: int = Query(24, ge=1, le=50),
    after: Optional[str] = Query(None),
):
    if collection and not search:
        sort_key, reverse = COLLECTION_SORTS.get(sort, COLLECTION_SORTS["featured"])
        data = shopify_graphql(
            f"""query CollectionProducts($handle: String!, $first: Int!, $after: String, $sortKey: ProductCollectionSortKeys!, $reverse: Boolean!) {{
              collection(handle: $handle) {{
                handle title
                products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse) {{
                  nodes {{ {PRODUCT_FIELDS} }} pageInfo {{ hasNextPage endCursor }}
                }}
              }}
            }}""",
            {"handle": collection, "first": first, "after": after, "sortKey": sort_key, "reverse": reverse},
        )
        found = data.get("collection")
        if not found:
            raise HTTPException(status_code=404, detail="Collection not found")
        result = found.get("products", {})
        return {
            "products": [product_card(item) for item in result.get("nodes", [])],
            "pageInfo": result.get("pageInfo", {}),
            "collection": {"handle": found.get("handle"), "title": found.get("title")},
        }

    sort_key, reverse = PRODUCT_SORTS.get(sort, PRODUCT_SORTS["newest"])
    data = shopify_graphql(
        f"""query Products($first: Int!, $after: String, $query: String, $sortKey: ProductSortKeys!, $reverse: Boolean!) {{
          products(first: $first, after: $after, query: $query, sortKey: $sortKey, reverse: $reverse) {{
            nodes {{ {PRODUCT_FIELDS} }} pageInfo {{ hasNextPage endCursor }}
          }}
        }}""",
        {"first": first, "after": after, "query": search or None, "sortKey": sort_key, "reverse": reverse},
    )
    result = data.get("products", {})
    return {"products": [product_card(item) for item in result.get("nodes", [])], "pageInfo": result.get("pageInfo", {})}


@api_router.get("/storefront/products/{handle}")
def storefront_product(handle: str):
    data = shopify_graphql(
        f"""query Product($handle: String!) {{ product(handle: $handle) {{ {PRODUCT_FIELDS}
          images(first: 8) {{ nodes {{ url altText }} }} options {{ id name values }} }} }}""",
        {"handle": handle},
    )
    product = data.get("product")
    if not product:
        raise HTTPException(status_code=404, detail="Book not found")
    result = product_card(product)
    result["images"] = [
        {"src": image_data(item.get("url")), "alt": item.get("altText") or product.get("title")}
        for item in product.get("images", {}).get("nodes", [])
    ]
    result["options"] = product.get("options", [])
    return result


CART_FIELDS = """
id checkoutUrl totalQuantity
cost { subtotalAmount { amount currencyCode } totalAmount { amount currencyCode } }
lines(first: 100) { nodes { id quantity merchandise { ... on ProductVariant { id title price { amount currencyCode } product { handle title featuredImage { url altText } } } } } }
"""


class CartLine(BaseModel):
    merchandiseId: str
    quantity: int = Field(ge=1, le=99)


class CartCreateInput(BaseModel):
    lines: list[CartLine] = Field(default_factory=list)


class CartUpdateInput(BaseModel):
    lines: list[dict[str, Any]] = Field(default_factory=list)


class DiscountInput(BaseModel):
    discountCodes: list[str] = Field(default_factory=list)


def format_cart(cart: dict[str, Any]) -> dict[str, Any]:
    lines = []
    for line in cart.get("lines", {}).get("nodes", []):
        merchandise = line.get("merchandise") or {}
        product = merchandise.get("product") or {}
        featured = product.get("featuredImage") or {}
        lines.append(
            {
                "id": line.get("id"),
                "quantity": line.get("quantity"),
                "merchandiseId": merchandise.get("id"),
                "title": product.get("title", merchandise.get("title", "Book")),
                "variantTitle": merchandise.get("title"),
                "handle": product.get("handle"),
                "price": money(merchandise.get("price")),
                "image": {"src": image_data(featured.get("url")), "alt": featured.get("altText") or product.get("title")},
            }
        )
    return {
        "id": cart.get("id"),
        "checkoutUrl": cart.get("checkoutUrl"),
        "totalQuantity": cart.get("totalQuantity", 0),
        "cost": cart.get("cost", {}),
        "lines": lines,
    }


def cart_mutation(operation: str, variables: dict[str, Any]) -> dict[str, Any]:
    data = shopify_graphql(
        f"""mutation CartOperation($cartId: ID!, $lines: [CartLineInput!]) {{
          {operation}(cartId: $cartId, lines: $lines) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        variables,
    )
    payload = data.get(operation, {})
    if payload.get("userErrors"):
        raise HTTPException(status_code=400, detail=payload["userErrors"][0].get("message", "Cart update failed"))
    return format_cart(payload.get("cart") or {})


@api_router.post("/cart")
def create_cart(input: CartCreateInput):
    data = shopify_graphql(
        f"""mutation CreateCart($lines: [CartLineInput!]) {{
          cartCreate(input: {{ lines: $lines }}) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        {"lines": [item.model_dump() for item in input.lines]},
    )
    payload = data.get("cartCreate", {})
    if payload.get("userErrors"):
        raise HTTPException(status_code=400, detail=payload["userErrors"][0].get("message", "Cart could not be created"))
    return format_cart(payload.get("cart") or {})


@api_router.get("/cart/{cart_id:path}")
def get_cart(cart_id: str):
    data = shopify_graphql(f"query Cart($id: ID!) {{ cart(id: $id) {{ {CART_FIELDS} }} }}", {"id": cart_id})
    if not data.get("cart"):
        raise HTTPException(status_code=404, detail="Cart not found")
    return format_cart(data["cart"])


@api_router.post("/cart/{cart_id:path}/lines")
def add_cart_lines(cart_id: str, input: CartCreateInput):
    return cart_mutation("cartLinesAdd", {"cartId": cart_id, "lines": [item.model_dump() for item in input.lines]})


@api_router.put("/cart/{cart_id:path}/lines")
def update_cart_lines(cart_id: str, input: CartUpdateInput):
    return cart_mutation("cartLinesUpdate", {"cartId": cart_id, "lines": input.lines})


@api_router.post("/cart/{cart_id:path}/discount")
def update_discount(cart_id: str, input: DiscountInput):
    data = shopify_graphql(
        f"""mutation Discount($cartId: ID!, $discountCodes: [String!]!) {{
          cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        {"cartId": cart_id, "discountCodes": input.discountCodes},
    )
    payload = data.get("cartDiscountCodesUpdate", {})
    if payload.get("userErrors"):
        raise HTTPException(status_code=400, detail=payload["userErrors"][0].get("message", "Coupon could not be applied"))
    return format_cart(payload.get("cart") or {})


class CustomerCredentials(BaseModel):
    email: str
    password: str
    firstName: Optional[str] = None
    lastName: Optional[str] = None


CUSTOMER_FIELDS = """
id firstName lastName email phone
addresses(first: 20) { nodes { id firstName lastName address1 address2 city province country zip phone } }
orders(first: 20, sortKey: PROCESSED_AT, reverse: true) { nodes { id name processedAt financialStatus fulfillmentStatus currentTotalPrice { amount currencyCode } lineItems(first: 10) { nodes { title quantity } } } }
"""


def user_errors(payload: dict[str, Any], key: str) -> None:
    errors = payload.get(key) or []
    if errors:
        raise HTTPException(status_code=400, detail=errors[0].get("message", "Shopify customer request failed"))


@api_router.post("/auth/register")
def register_customer(input: CustomerCredentials):
    data = shopify_graphql(
        """mutation Register($input: CustomerCreateInput!) { customerCreate(input: $input) { customer { id email firstName lastName } customerUserErrors { field message } } }""",
        {"input": input.model_dump(exclude_none=True)},
    )
    payload = data.get("customerCreate", {})
    user_errors(payload, "customerUserErrors")
    return payload.get("customer")


@api_router.post("/auth/login")
def login_customer(input: CustomerCredentials):
    data = shopify_graphql(
        """mutation Login($input: CustomerAccessTokenCreateInput!) { customerAccessTokenCreate(input: $input) { customerAccessToken { accessToken expiresAt } customerUserErrors { field message } } }""",
        {"input": {"email": input.email, "password": input.password}},
    )
    payload = data.get("customerAccessTokenCreate", {})
    user_errors(payload, "customerUserErrors")
    token = payload.get("customerAccessToken")
    if not token:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return token


def require_token(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sign in to continue")
    return authorization.split(" ", 1)[1]


@api_router.get("/auth/me")
def get_customer(authorization: Optional[str] = Header(None)):
    token = require_token(authorization)
    data = shopify_graphql(f"query Customer($token: String!) {{ customer(customerAccessToken: $token) {{ {CUSTOMER_FIELDS} }} }}", {"token": token})
    if not data.get("customer"):
        raise HTTPException(status_code=401, detail="Your session has expired")
    return data["customer"]


@api_router.post("/auth/recover")
def recover_customer(input: dict[str, str]):
    data = shopify_graphql(
        "mutation Recover($email: String!) { customerRecover(email: $email) { customerUserErrors { field message } } }",
        {"email": input.get("email", "")},
    )
    user_errors(data.get("customerRecover", {}), "customerUserErrors")
    return {"message": "If an account exists, a reset email has been sent."}


app.include_router(api_router)
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_credentials=False, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])