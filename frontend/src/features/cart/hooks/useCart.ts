"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { CartView } from "@marketplace/shared";
import { queryKeys } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { errorMessage } from "@/services/api-client";
import { cartApi } from "../services/cartApi";

/** Cart of the signed-in buyer; `cart` is null for everyone else. */
export function useCart() {
  const { user } = useCurrentUser();
  const isBuyer = user?.role === "BUYER";
  const query = useQuery({
    queryKey: queryKeys.cart,
    queryFn: async () => (await cartApi.get()).cart,
    enabled: isBuyer,
    staleTime: 10_000,
  });
  return { ...query, isBuyer, cart: isBuyer ? (query.data ?? null) : null };
}

export function useCartMutations() {
  const qc = useQueryClient();
  const onSuccess = (data: { cart: CartView }) => qc.setQueryData(queryKeys.cart, data.cart);
  const onError = (err: unknown) => {
    toast.error(errorMessage(err));
    // Server state may have moved (stock changed, product delisted): resync.
    void qc.invalidateQueries({ queryKey: queryKeys.cart });
  };
  type Line = { productId: string; quantity: number };

  return {
    add: useMutation({ mutationFn: ({ productId, quantity }: Line) => cartApi.add(productId, quantity), onSuccess, onError }),
    update: useMutation({ mutationFn: ({ productId, quantity }: Line) => cartApi.update(productId, quantity), onSuccess, onError }),
    remove: useMutation({ mutationFn: (productId: string) => cartApi.remove(productId), onSuccess, onError }),
    clear: useMutation({ mutationFn: cartApi.clear, onSuccess, onError }),
  };
}
