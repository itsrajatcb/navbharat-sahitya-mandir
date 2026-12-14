// Shared bag state: one cached Shopify cart for the whole app, so the bag
// badge, the book cards and the Bag screen always agree.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, Cart, getCartId, saveCartId } from "@/src/api";

export const CART_QUERY_KEY = ["cart"] as const;

export function useCart() {
  return useQuery({
    queryKey: CART_QUERY_KEY,
    queryFn: async (): Promise<Cart | null> => {
      const id = await getCartId();
      if (!id) return null;
      try { return await api.cart(id); } catch { return null; }
    },
    staleTime: 30_000,
  });
}

export function useAddToBag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variantId: string) => {
      const id = await getCartId();
      let cart: Cart;
      if (id) {
        // An old or completed cart can't take new lines; start a fresh one.
        try { cart = await api.addToCart(id, variantId); } catch { cart = await api.createCart(variantId); }
      } else {
        cart = await api.createCart(variantId);
      }
      await saveCartId(cart.id);
      return cart;
    },
    onSuccess: (cart) => queryClient.setQueryData(CART_QUERY_KEY, cart),
  });
}
