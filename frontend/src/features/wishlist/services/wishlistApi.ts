import type { WishlistEntry } from "@marketplace/shared";
import { apiFetch } from "@/services/api-client";

type Ids = { productIds: string[] };

export const wishlistApi = {
  list: () => apiFetch<{ items: WishlistEntry[] }>("/wishlist"),
  ids: () => apiFetch<Ids>("/wishlist/ids"),
  add: (productId: string) => apiFetch<Ids>(`/wishlist/${productId}`, { method: "PUT" }),
  remove: (productId: string) => apiFetch<Ids>(`/wishlist/${productId}`, { method: "DELETE" }),
};
