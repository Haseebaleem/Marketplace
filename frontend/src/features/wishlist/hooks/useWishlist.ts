"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { errorMessage } from "@/services/api-client";
import { LOCALE_COOKIE, readCookie, resolveLocale } from "@/i18n/config";
import { translate } from "@/i18n/translate";

const currentLocale = () => resolveLocale(readCookie(LOCALE_COOKIE));
import { wishlistApi } from "../services/wishlistApi";

/** Saved product ids of the signed-in buyer (empty for everyone else). */
export function useWishlistIds() {
  const { user } = useCurrentUser();
  const isBuyer = user?.role === "BUYER";
  const query = useQuery({
    queryKey: queryKeys.wishlistIds,
    queryFn: async () => (await wishlistApi.ids()).productIds,
    enabled: isBuyer,
    staleTime: 30_000,
  });
  return { ids: isBuyer ? new Set(query.data ?? []) : new Set<string>(), count: isBuyer ? (query.data?.length ?? 0) : 0, isBuyer };
}

export function useToggleWishlist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, saved }: { productId: string; saved: boolean }) =>
      saved ? wishlistApi.remove(productId) : wishlistApi.add(productId),
    // Optimistic: the heart fills immediately.
    onMutate: async ({ productId, saved }) => {
      await qc.cancelQueries({ queryKey: queryKeys.wishlistIds });
      const previous = qc.getQueryData<string[]>(queryKeys.wishlistIds);
      qc.setQueryData<string[]>(queryKeys.wishlistIds, (ids = []) =>
        saved ? ids.filter((id) => id !== productId) : [...ids, productId],
      );
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(queryKeys.wishlistIds, ctx.previous);
      toast.error(errorMessage(err));
    },
    onSuccess: (res, { saved }) => {
      qc.setQueryData(queryKeys.wishlistIds, res.productIds);
      void qc.invalidateQueries({ queryKey: queryKeys.wishlist, exact: true });
      toast.success(translate(currentLocale(), saved ? "Removed from your wishlist" : "Saved to your wishlist"));
    },
  });
}
