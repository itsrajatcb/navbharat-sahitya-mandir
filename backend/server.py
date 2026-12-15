import json
import logging
import os
import threading
import time
from pathlib import Path
from typing import Any, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException, Query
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


def metafield_entry(item: dict[str, Any]) -> tuple[Optional[str], list[dict[str, str]]]:
    """Readable value and any linked books for one metafield."""
    kind = item.get("type") or ""
    raw = item.get("value")
    nodes = ((item.get("references") or {}).get("nodes")) or ([item["reference"]] if item.get("reference") else [])
    links = [{"handle": n["handle"], "title": n.get("title") or n["handle"]} for n in nodes if n and n.get("handle")]
    if links:
        return ", ".join(link["title"] for link in links), links
    if kind == "boolean" or raw in ("true", "false"):
        return ("Yes" if raw == "true" else None), []
    return metafield_text(raw), []


def book_metadata(product: dict[str, Any]) -> dict[str, Any]:
    """Author and the "Product Details" table, from the store's metafields (vendor is the publisher)."""
    found: dict[str, tuple[Optional[str], list[dict[str, str]]]] = {}
    for item in product.get("metafields") or []:
        if item:
            found[f"{item.get('namespace')}.{item.get('key')}"] = metafield_entry(item)
    books = book_config()
    author_ns, author_key = split_metafield(books["author"])
    details = []
    for item in books["details"]:
        value, links = None, []
        for ref in as_list(item.get("metafield")):
            ns, key = split_metafield(ref)
            value, links = found.get(f"{ns}.{key}", (None, []))
            if value:
                break
        if not value and "vendor" in (item.get("field"), item.get("fallbackField")):
            value, links = product.get("vendor"), []
        if value:
            entry: dict[str, Any] = {"label": item.get("label", ""), "value": value}
            if links:
                entry["links"] = links
            details.append(entry)
    publisher = next((d["value"] for d in details if d["label"].lower() == "publisher"), None)
    return {"author": found.get(f"{author_ns}.{author_key}", (None, []))[0], "publisher": publisher or product.get("vendor"), "details": details}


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
        **book_metadata(product),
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


def as_list(value: Any) -> list[str]:
    """A config field may name one metafield or several alternatives."""
    if not value:
        return []
    return [value] if isinstance(value, str) else [str(item) for item in value]


def split_metafield(ref: str) -> tuple[str, str]:
    namespace, _, key = ref.partition(".")
    return (namespace, key) if key else ("custom", namespace)


def metafield_query(refs: list[str], with_links: bool = False) -> str:
    """GraphQL piece asking Shopify for these product metafields, e.g. ["custom.author"].
    with_links also fetches linked books, for fields that point to other products."""
    if not refs:
        return ""
    ids = ", ".join(f'{{namespace: "{ns}", key: "{key}"}}' for ns, key in map(split_metafield, refs))
    links = " reference { ... on Product { handle title } } references(first: 12) { nodes { ... on Product { handle title } } }" if with_links else ""
    return f"metafields(identifiers: [{ids}]) {{ namespace key value type{links} }}"


def metafield_text(value: Optional[str]) -> Optional[str]:
    """List metafields arrive as JSON text like ["A","B"]; show them as "A, B"."""
    if value is None:
        return None
    text = value.strip()
    if text.startswith("gid://"):
        return None  # a link to another Shopify object, not readable text
    if text.startswith("["):
        try:
            items = json.loads(text)
            return ", ".join(str(item) for item in items if item not in (None, "") and not str(item).startswith("gid://")) or None
        except ValueError:
            pass
    return text or None


def book_config() -> dict[str, Any]:
    config = load_config()
    return {"author": config.get("authorMetafield", "custom.author"), "details": config.get("bookDetails", [])}


def card_fields() -> str:
    """Fields for book cards in lists: the basics plus the author."""
    return PRODUCT_FIELDS + metafield_query([book_config()["author"]])


def detail_fields() -> str:
    """Fields for the book page: the basics plus every book-detail metafield."""
    books = book_config()
    refs = [books["author"]] + [ref for item in books["details"] for ref in as_list(item.get("metafield"))]
    return PRODUCT_FIELDS + metafield_query(list(dict.fromkeys(refs)), with_links=True)


@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


@api_router.get("/")
async def root():
    return {"message": "Navbharat Shopify storefront"}


CONFIG_PATH = ROOT_DIR / "app_config.json"
CACHE_SECONDS = int(os.getenv("CACHE_SECONDS", "120"))
_cache: dict[str, tuple[float, Any]] = {}
_cache_lock = threading.Lock()


def load_config() -> dict[str, Any]:
    with open(CONFIG_PATH, encoding="utf-8") as handle:
        return json.load(handle)


def cached(key: str, build):
    """Keep home/category data for CACHE_SECONDS so the app stays fast and Shopify isn't asked on every visit."""
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < CACHE_SECONDS:
            return hit[1]
    value = build()
    with _cache_lock:
        _cache[key] = (now, value)
    return value


def build_categories(config: dict[str, Any]) -> list[dict[str, Any]]:
    entries = [item for group in config.get("categoryGroups", []) for item in group.get("collections", [])]
    found: dict[str, dict[str, Any]] = {}
    if entries:
        args = ", ".join(f"$c{i}: String!" for i in range(len(entries)))
        body = " ".join(f"c{i}: collection(handle: $c{i}) {{ handle title image {{ url altText }} }}" for i in range(len(entries)))
        data = shopify_graphql(f"query Categories({args}) {{ {body} }}", {f"c{i}": item["collection"] for i, item in enumerate(entries)})
        for i, item in enumerate(entries):
            if data.get(f"c{i}"):
                found[item["collection"]] = data[f"c{i}"]
    groups = []
    for group in config.get("categoryGroups", []):
        items = []
        for item in group.get("collections", []):
            shop = found.get(item["collection"])
            if not shop:
                continue  # collection missing in Shopify: hide it rather than show a broken tile
            items.append(
                {
                    "handle": item["collection"],
                    "title": item.get("title") or shop.get("title"),
                    "icon": item.get("icon", "book-outline"),
                    "image": image_data((shop.get("image") or {}).get("url"), 300),
                }
            )
        if items:
            groups.append({"title": group.get("title", ""), "collections": items})
    return groups


def build_home() -> dict[str, Any]:
    config = load_config()
    shelves_config = config.get("shelves", [])
    shelves = []
    if shelves_config:
        args = ", ".join(f"$s{i}: String!" for i in range(len(shelves_config)))
        body = " ".join(
            f"s{i}: collection(handle: $s{i}) {{ handle title products(first: 10, sortKey: COLLECTION_DEFAULT) {{ nodes {{ {card_fields()} }} }} }}"
            for i in range(len(shelves_config))
        )
        data = shopify_graphql(f"query Shelves({args}) {{ {body} }}", {f"s{i}": item["collection"] for i, item in enumerate(shelves_config)})
        for i, item in enumerate(shelves_config):
            shop = data.get(f"s{i}")
            products = [product_card(node) for node in ((shop or {}).get("products") or {}).get("nodes", [])]
            if products:
                shelves.append({"handle": item["collection"], "title": item.get("title") or shop.get("title"), "products": products})
    return {
        "announcement": config.get("announcement", ""),
        "freeShippingMinBooks": config.get("freeShippingMinBooks", 3),
        "accountDeletionUrl": config.get("accountDeletionUrl", ""),
        "banners": config.get("banners", []),
        "shelves": shelves,
        "categoryGroups": cached("categories", lambda: build_categories(config)),
    }


@api_router.get("/storefront/home")
def storefront_home():
    return cached("home", build_home)


CHECK_NAMESPACES = ["custom", "facts", "my_fields", "book", "books", "product", "details", "specs", "descriptors"]
CHECK_KEYS = ["author", "authors", "writer", "format", "bound", "binding", "edition", "editon", "language", "pages", "no_of_pages",
              "number_of_pages", "page_count", "total_pages", "publication_year", "year", "published_year", "year_of_publication",
              "publisher", "isbn", "isbn_13", "subject", "genre", "translator", "translated_books"]


@api_router.get("/storefront/metafield-check/{handle}")
def metafield_check(handle: str):
    """Finds which book-detail metafields Shopify shares with this app, so app_config.json can use the right names."""
    refs = [f"{ns}.{key}" for ns in CHECK_NAMESPACES for key in CHECK_KEYS]
    data = shopify_graphql(
        f"""query Check($handle: String!) {{ product(handle: $handle) {{ title vendor {metafield_query(refs)} }} }}""",
        {"handle": handle},
    )
    product = data.get("product")
    if not product:
        raise HTTPException(status_code=404, detail="Book not found")
    found = {f"{m['namespace']}.{m['key']}": f"{m.get('value')}  [{m.get('type')}]" for m in product.get("metafields") or [] if m}
    return {
        "title": product.get("title"),
        "vendor (publisher)": product.get("vendor"),
        "metafields found": found,
        "configured": book_config(),
        "note": "If 'metafields found' is empty, turn on Storefront access for these fields in Shopify admin > Settings > Custom data > Products.",
    }


@api_router.get("/storefront/categories")
def storefront_categories():
    return {"categoryGroups": cached("categories", lambda: build_categories(load_config()))}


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
                  nodes {{ {card_fields()} }} pageInfo {{ hasNextPage endCursor }}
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
            nodes {{ {card_fields()} }} pageInfo {{ hasNextPage endCursor }}
          }}
        }}""",
        {"first": first, "after": after, "query": search or None, "sortKey": sort_key, "reverse": reverse},
    )
    result = data.get("products", {})
    return {"products": [product_card(item) for item in result.get("nodes", [])], "pageInfo": result.get("pageInfo", {})}


@api_router.get("/storefront/products/{handle}")
def storefront_product(handle: str):
    data = shopify_graphql(
        f"""query Product($handle: String!) {{ product(handle: $handle) {{ {detail_fields()}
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
discountCodes { code applicable }
discountAllocations { discountedAmount { amount currencyCode } }
lines(first: 100) { nodes { id quantity
  discountAllocations { discountedAmount { amount currencyCode } }
  merchandise { ... on ProductVariant { id title price { amount currencyCode } product { handle title featuredImage { url altText } } } } } }
"""


class CartLine(BaseModel):
    merchandiseId: str
    quantity: int = Field(ge=1, le=99)


class CartLineChange(BaseModel):
    id: str  # the cart line's id
    quantity: int = Field(ge=0, le=99)  # 0 removes the line


class CartCreateInput(BaseModel):
    lines: list[CartLine] = Field(default_factory=list)


# The cart id travels in the request body (not the web address): Shopify cart ids
# contain "?key=...", which can get cut off when placed inside a URL path.
class CartAddInput(BaseModel):
    cartId: str
    lines: list[CartLine] = Field(min_length=1)


class CartUpdateInput(BaseModel):
    cartId: str
    lines: list[CartLineChange] = Field(min_length=1)


class CartRemoveInput(BaseModel):
    cartId: str
    lineIds: list[str] = Field(min_length=1)


class DiscountInput(BaseModel):
    cartId: str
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
    # Total saved through coupons: bag-level discounts plus discounts on individual books.
    allocations = list(cart.get("discountAllocations") or [])
    for line in cart.get("lines", {}).get("nodes", []):
        allocations += line.get("discountAllocations") or []
    saved = sum(float((a.get("discountedAmount") or {}).get("amount") or 0) for a in allocations)
    currency = ((cart.get("cost") or {}).get("subtotalAmount") or {}).get("currencyCode", "INR")
    return {
        "id": cart.get("id"),
        "checkoutUrl": cart.get("checkoutUrl"),
        "totalQuantity": cart.get("totalQuantity", 0),
        "cost": cart.get("cost", {}),
        "discountCodes": [{"code": d.get("code"), "applicable": bool(d.get("applicable"))} for d in cart.get("discountCodes") or []],
        "discountTotal": {"amount": f"{saved:.2f}", "currencyCode": currency} if saved > 0 else None,
        "lines": lines,
    }


def cart_result(data: dict[str, Any], operation: str, failure: str) -> dict[str, Any]:
    payload = data.get(operation) or {}
    if payload.get("userErrors"):
        raise HTTPException(status_code=400, detail=payload["userErrors"][0].get("message") or failure)
    if not payload.get("cart"):
        # Shopify returns no cart when the id is unknown or the order was already placed.
        raise HTTPException(status_code=404, detail="Cart not found")
    return format_cart(payload["cart"])


def fetch_cart(cart_id: str) -> Optional[dict[str, Any]]:
    data = shopify_graphql(f"query Cart($id: ID!) {{ cart(id: $id) {{ {CART_FIELDS} }} }}", {"id": cart_id})
    return data.get("cart")


@api_router.post("/cart")
def create_cart(input: CartCreateInput):
    data = shopify_graphql(
        f"""mutation CreateCart($lines: [CartLineInput!]) {{
          cartCreate(input: {{ lines: $lines }}) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        {"lines": [item.model_dump() for item in input.lines]},
    )
    return cart_result(data, "cartCreate", "Cart could not be created")


@api_router.get("/cart")
def get_cart(id: str = Query(..., min_length=1)):
    cart = fetch_cart(id)
    if not cart:
        raise HTTPException(status_code=404, detail="Cart not found")
    return format_cart(cart)


@api_router.post("/cart/lines")
def add_cart_lines(input: CartAddInput):
    data = shopify_graphql(
        f"""mutation AddLines($cartId: ID!, $lines: [CartLineInput!]!) {{
          cartLinesAdd(cartId: $cartId, lines: $lines) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        {"cartId": input.cartId, "lines": [item.model_dump() for item in input.lines]},
    )
    return cart_result(data, "cartLinesAdd", "Could not add to bag")


def remove_lines(cart_id: str, line_ids: list[str]) -> dict[str, Any]:
    data = shopify_graphql(
        f"""mutation RemoveLines($cartId: ID!, $lineIds: [ID!]!) {{
          cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        {"cartId": cart_id, "lineIds": line_ids},
    )
    return cart_result(data, "cartLinesRemove", "Could not remove from bag")


@api_router.put("/cart/lines")
def update_cart_lines(input: CartUpdateInput):
    """Change quantities; a quantity of 0 removes that book."""
    removed = [line.id for line in input.lines if line.quantity == 0]
    changed = [{"id": line.id, "quantity": line.quantity} for line in input.lines if line.quantity > 0]
    result: Optional[dict[str, Any]] = None
    if changed:
        data = shopify_graphql(
            f"""mutation UpdateLines($cartId: ID!, $lines: [CartLineUpdateInput!]!) {{
              cartLinesUpdate(cartId: $cartId, lines: $lines) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
            }}""",
            {"cartId": input.cartId, "lines": changed},
        )
        result = cart_result(data, "cartLinesUpdate", "Could not update the bag")
    if removed:
        result = remove_lines(input.cartId, removed)
    return result


@api_router.post("/cart/lines/remove")
def remove_cart_lines(input: CartRemoveInput):
    return remove_lines(input.cartId, input.lineIds)


def set_discount_codes(cart_id: str, codes: list[str]) -> dict[str, Any]:
    data = shopify_graphql(
        f"""mutation Discount($cartId: ID!, $discountCodes: [String!]!) {{
          cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {{ cart {{ {CART_FIELDS} }} userErrors {{ field message }} }}
        }}""",
        {"cartId": cart_id, "discountCodes": codes},
    )
    return cart_result(data, "cartDiscountCodesUpdate", "Coupon could not be applied")


@api_router.post("/cart/discount")
def update_discount(input: DiscountInput):
    """Apply a coupon. Shopify accepts any text as a code but marks unknown or
    unusable codes as not applicable; those are taken off again and reported."""
    wanted = [code.strip() for code in input.discountCodes if code.strip()]
    cart = set_discount_codes(input.cartId, wanted)
    if not wanted:
        return cart  # coupon removed
    rejected = [d["code"] for d in cart["discountCodes"] if not d["applicable"]]
    if rejected:
        valid = [d["code"] for d in cart["discountCodes"] if d["applicable"]]
        set_discount_codes(input.cartId, valid)
        raise HTTPException(
            status_code=400,
            detail=f"Coupon “{rejected[0]}” isn't valid, or can't be used with the books in your bag.",
        )
    return cart


app.include_router(api_router)
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_credentials=False, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])