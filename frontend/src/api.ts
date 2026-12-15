import Constants from "expo-constants";
import { storage } from "@/src/utils/storage";

const API_BASE_URL = String(Constants.expoConfig?.extra?.backendUrl ?? process.env.EXPO_PUBLIC_BACKEND_URL ?? "").replace(/\/$/, "");
const STORE_URL = String(process.env.EXPO_PUBLIC_STORE_URL ?? "https://navbharatonline.com").replace(/\/$/, "");
const ACCOUNT_URL = String(process.env.EXPO_PUBLIC_ACCOUNT_URL ?? "https://account.navbharatonline.com").replace(/\/$/, "");

export const links = {
  store: STORE_URL,
  account: ACCOUNT_URL,
  orders: `${ACCOUNT_URL}/orders`,
  about: `${STORE_URL}/pages/about-us`,
  contact: `${STORE_URL}/pages/contact-us`,
  shipping: `${STORE_URL}/policies/shipping-policy`,
  refund: `${STORE_URL}/pages/return-policy`,
  privacy: `${STORE_URL}/policies/privacy-policy`,
  terms: `${STORE_URL}/policies/terms-of-service`,
};

const CART_KEY = "shopify_cart_id";
const WISHLIST_KEY = "navbharat_wishlist";
const BOOKSHELF_KEY = "navbharat_bookshelf";
const RECENT_SEARCH_KEY = "navbharat_recent_searches";

export type Money = { amount: string; currencyCode: string };
export type ImageRef = { src?: string | null; alt?: string };
export type Product = {
  id: string; handle: string; title: string; vendor: string; description: string; productType: string;
  /** Author from the store's "Author" field; vendor is the publisher. */
  author?: string | null;
  /** Publisher from the store's "Publisher" field, or the vendor. */
  publisher?: string | null;
  /** The "Product Details" table (Author, Format, Pages, ISBN…). */
  details?: { label: string; value: string; links?: { handle: string; title: string }[] }[];
  tags: string[]; price: Money | null; compareAtPrice: Money | null; availableForSale: boolean;
  image?: ImageRef; images?: ImageRef[];
  variants: { id: string; title: string; price: Money | null; availableForSale: boolean }[];
  options?: { id: string; name: string; values: string[] }[];
};
export type Banner = { image: string; imageWide?: string; alt?: string; collection?: string; search?: string };
export type Shelf = { handle: string; title: string; products: Product[] };
export type CategoryItem = { handle: string; title: string; icon: string; image?: string | null };
export type CategoryGroup = { title: string; collections: CategoryItem[] };
export type Home = { announcement: string; freeShippingMinBooks: number; accountDeletionUrl?: string; banners: Banner[]; shelves: Shelf[]; categoryGroups: CategoryGroup[] };
export type ProductList = { products: Product[]; pageInfo: { hasNextPage: boolean; endCursor?: string }; collection?: { handle: string; title: string } };
export type Cart = {
  id: string; checkoutUrl?: string; totalQuantity: number; cost: { subtotalAmount?: Money; totalAmount?: Money };
  /** Coupons on the bag; only applicable ones are kept by the backend. */
  discountCodes?: { code: string; applicable: boolean }[];
  /** Total saved through coupons. */
  discountTotal?: Money | null;
  lines: CartLine[];
};
export type CartLine = { id: string; quantity: number; merchandiseId: string; title: string; variantTitle?: string; handle?: string; price: Money | null; image?: ImageRef };

/** An error from the backend, with its HTTP status (e.g. 404 when a bag no longer exists). */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(typeof payload.detail === "string" ? payload.detail : "Something went wrong. Please try again.", response.status);
  return payload as T;
}

export const api = {
  home: () => request<Home>("/storefront/home"),
  categories: () => request<{ categoryGroups: CategoryGroup[] }>("/storefront/categories"),
  products: (search = "", sort = "newest", collection = "", after?: string) =>
    request<ProductList>(`/storefront/products?search=${encodeURIComponent(search)}&sort=${sort}&collection=${encodeURIComponent(collection)}${after ? `&after=${encodeURIComponent(after)}` : ""}`),
  product: (handle: string) => request<Product>(`/storefront/products/${encodeURIComponent(handle)}`),
  // The bag id goes in the body or query string, never inside the path (it contains "?key=").
  cart: (id: string) => request<Cart>(`/cart?id=${encodeURIComponent(id)}`),
  createCart: (merchandiseId: string) => request<Cart>("/cart", { method: "POST", body: JSON.stringify({ lines: [{ merchandiseId, quantity: 1 }] }) }),
  addToCart: (cartId: string, merchandiseId: string) => request<Cart>("/cart/lines", { method: "POST", body: JSON.stringify({ cartId, lines: [{ merchandiseId, quantity: 1 }] }) }),
  /** Change quantities; quantity 0 removes that book. */
  updateCart: (cartId: string, lines: { id: string; quantity: number }[]) => request<Cart>("/cart/lines", { method: "PUT", body: JSON.stringify({ cartId, lines }) }),
  removeFromCart: (cartId: string, lineIds: string[]) => request<Cart>("/cart/lines/remove", { method: "POST", body: JSON.stringify({ cartId, lineIds }) }),
  discount: (cartId: string, code: string) => request<Cart>("/cart/discount", { method: "POST", body: JSON.stringify({ cartId, discountCodes: code ? [code] : [] }) }),
};

// ---- Bag (Shopify cart id kept on the device) ----
export async function getCartId() { return storage.getItem<string | null>(CART_KEY, null); }
export async function saveCartId(id: string) { return storage.setItem(CART_KEY, id); }

// ---- Wishlist (book handles kept on the device) ----
export async function getWishlistHandles() {
  const value = await storage.getItem<string>(WISHLIST_KEY, "");
  return value ? value.split(",").filter(Boolean) : [];
}
export async function toggleWishlist(handle: string) {
  const handles = await getWishlistHandles();
  const next = handles.includes(handle) ? handles.filter((item) => item !== handle) : [...handles, handle];
  await storage.setItem(WISHLIST_KEY, next.join(","));
  return next.includes(handle);
}

// ---- My Bookshelf: want to read / reading / read (kept on the device) ----
export type ShelfStatus = "want" | "reading" | "read";
export const shelfLabels: Record<ShelfStatus, string> = { want: "Want to read", reading: "Reading", read: "Read" };
export type ShelfEntry = { handle: string; title: string; vendor: string; author?: string | null; image?: string | null; status: ShelfStatus; updatedAt: number };

export async function getBookshelf(): Promise<Record<string, ShelfEntry>> {
  const raw = await storage.getItem<string>(BOOKSHELF_KEY, "");
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, ShelfEntry>; } catch { return {}; }
}
export async function setShelfStatus(product: Pick<Product, "handle" | "title" | "vendor" | "image"> & { author?: string | null }, status: ShelfStatus | null) {
  const shelf = await getBookshelf();
  if (status) shelf[product.handle] = { handle: product.handle, title: product.title, vendor: product.vendor, author: product.author ?? null, image: product.image?.src ?? null, status, updatedAt: Date.now() };
  else delete shelf[product.handle];
  await storage.setItem(BOOKSHELF_KEY, JSON.stringify(shelf));
  return shelf;
}

// ---- Recent searches ----
export async function getRecentSearches() {
  const raw = await storage.getItem<string>(RECENT_SEARCH_KEY, "");
  return raw ? raw.split("\n").filter(Boolean) : [];
}
export async function addRecentSearch(term: string) {
  const clean = term.trim();
  if (!clean) return getRecentSearches();
  const next = [clean, ...(await getRecentSearches()).filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
  await storage.setItem(RECENT_SEARCH_KEY, next.join("\n"));
  return next;
}
export async function clearRecentSearches() { await storage.setItem(RECENT_SEARCH_KEY, ""); }
