import type { CartView } from "@marketplace/shared";
import { apiFetch } from "@/services/api-client";

type CartResponse = { cart: CartView };

export const cartApi = {
  get: () => apiFetch<CartResponse>("/cart"),
  add: (productId: string, quantity: number) =>
    apiFetch<CartResponse>("/cart/items", { method: "POST", body: { productId, quantity } }),
  update: (productId: string, quantity: number) =>
    apiFetch<CartResponse>(`/cart/items/${productId}`, { method: "PATCH", body: { quantity } }),
  remove: (productId: string) => apiFetch<CartResponse>(`/cart/items/${productId}`, { method: "DELETE" }),
  clear: () => apiFetch<CartResponse>("/cart", { method: "DELETE" }),
};
