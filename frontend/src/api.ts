import Constants from "expo-constants";
import { storage } from "@/src/utils/storage";

const API_BASE_URL = String(Constants.expoConfig?.extra?.backendUrl ?? process.env.EXPO_PUBLIC_BACKEND_URL ?? "").replace(/\/$/, "");
const CART_KEY = "shopify_cart_id";
export const AUTH_KEY = "shopify_customer_token";
const WISHLIST_KEY = "navbharat_wishlist";

export type Money = { amount: string; currencyCode: string };
export type Product = {
  id: string; handle: string; title: string; vendor: string; description: string; productType: string;
  tags: string[]; price: Money | null; compareAtPrice: Money | null; availableForSale: boolean;
  image?: { src?: string | null; alt?: string }; images?: { src?: string | null; alt?: string }[];
  variants: { id: string; title: string; price: Money | null; availableForSale: boolean }[];
  options?: { id: string; name: string; values: string[] }[];
};
export type Cart = { id: string; checkoutUrl?: string; totalQuantity: number; cost: { subtotalAmount?: Money; totalAmount?: Money }; lines: CartLine[] };
export type CartLine = { id: string; quantity: number; merchandiseId: string; title: string; variantTitle?: string; handle?: string; price: Money | null; image?: { src?: string | null; alt?: string } };
export type Customer = { id: string; firstName?: string; lastName?: string; email: string; phone?: string; addresses: Address[]; orders: Order[] };
export type Address = { id: string; firstName?: string; lastName?: string; address1: string; address2?: string; city: string; province?: string; country: string; zip: string; phone?: string };
export type Order = { id: string; name: string; processedAt: string; financialStatus?: string; fulfillmentStatus?: string; currentTotalPrice: Money; lineItems: { nodes: { title: string; quantity: number }[] } };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api${path}`, { ...init, headers: { "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || "Something went wrong");
  return payload as T;
}

export const api = {
  home: () => request<{ products: Product[]; bestsellers: Product[]; bestsellersHandle: string; collections: { id: string; handle: string; title: string; description: string; image?: { src?: string | null; alt?: string } }[] }>("/storefront/home"),
  products: (search = "", sort = "newest", collection = "") => request<{ products: Product[]; pageInfo: { hasNextPage: boolean; endCursor?: string }; collection?: { handle: string; title: string } }>(`/storefront/products?search=${encodeURIComponent(search)}&sort=${sort}&collection=${encodeURIComponent(collection)}`),
  product: (handle: string) => request<Product>(`/storefront/products/${encodeURIComponent(handle)}`),
  cart: (id: string) => request<Cart>(`/cart/${encodeURIComponent(id)}`),
  createCart: (merchandiseId: string) => request<Cart>("/cart", { method: "POST", body: JSON.stringify({ lines: [{ merchandiseId, quantity: 1 }] }) }),
  addToCart: (id: string, merchandiseId: string) => request<Cart>(`/cart/${encodeURIComponent(id)}/lines`, { method: "POST", body: JSON.stringify({ lines: [{ merchandiseId, quantity: 1 }] }) }),
  updateCart: (id: string, lines: { id: string; quantity: number }[]) => request<Cart>(`/cart/${encodeURIComponent(id)}/lines`, { method: "PUT", body: JSON.stringify({ lines }) }),
  discount: (id: string, code: string) => request<Cart>(`/cart/${encodeURIComponent(id)}/discount`, { method: "POST", body: JSON.stringify({ discountCodes: code ? [code] : [] }) }),
  register: (input: { email: string; password: string; firstName?: string; lastName?: string }) => request<{ id: string; email: string }>("/auth/register", { method: "POST", body: JSON.stringify(input) }),
  login: (email: string, password: string) => request<{ accessToken: string; expiresAt: string }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: (token: string) => request<Customer>("/auth/me", { headers: { Authorization: `Bearer ${token}` } }),
  recover: (email: string) => request<{ message: string }>("/auth/recover", { method: "POST", body: JSON.stringify({ email }) }),
};

export async function getCartId() { return storage.getItem<string | null>(CART_KEY, null); }
export async function saveCartId(id: string) { return storage.setItem(CART_KEY, id); }
export async function getAuthToken() { return storage.secureGet<string | null>(AUTH_KEY, null); }
export async function saveAuthToken(token: string) { return storage.secureSet(AUTH_KEY, token); }
export async function clearAuthToken() { return storage.secureRemove(AUTH_KEY); }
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