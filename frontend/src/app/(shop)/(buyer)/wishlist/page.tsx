"use client";

import { useQuery } from "@tanstack/react-query";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { useCart, useCartMutations } from "@/features/cart/hooks/useCart";
import { useCartDrawer } from "@/features/cart/hooks/useCartDrawer";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { RecentlyViewed } from "@/features/catalog/components/RecentlyViewed";
import { useToggleWishlist } from "@/features/wishlist/hooks/useWishlist";
import { wishlistApi } from "@/features/wishlist/services/wishlistApi";
import { useI18n } from "@/i18n/I18nProvider";

export default function WishlistPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.wishlist, queryFn: async () => (await wishlistApi.list()).items });
  const { cart } = useCart();
  const { add } = useCartMutations();
  const toggle = useToggleWishlist();
  const openCart = useCartDrawer();
  const inCart = new Set(cart?.items.map((i) => i.productId));
  const { t, tp } = useI18n();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow={t("Saved for later")}
        title={t("My wishlist")}
        description={data ? tp(data.length, "{count} product saved. Prices and stock update live.", "{count} products saved. Prices and stock update live.") : t("Products you've saved.")}
        actions={<ButtonLink href="/products" variant="outline" size="sm">{t("Keep shopping")}</ButtonLink>}
      />
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
      {isLoading && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />)}
        </div>
      )}
      {data && data.length === 0 && (
        <EmptyState
          icon={Heart}
          title={t("Your wishlist is empty")}
          description={t("Tap the heart on any product to save it here for later.")}
          action={<ButtonLink href="/products" size="sm">{t("Discover products")}</ButtonLink>}
        />
      )}
      {data && data.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {data.map(({ product }) => (
            <div key={product.id} className="flex flex-col gap-2">
              {product.available ? (
                <ProductCard product={product} />
              ) : (
                <div className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-4 text-center">
                  <p className="text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-muted-foreground">{t("No longer available")}</p>
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={!product.available || product.stock === 0 || inCart.has(product.id)}
                  loading={add.isPending && add.variables?.productId === product.id}
                  onClick={() => add.mutate({ productId: product.id, quantity: 1 }, { onSuccess: () => openCart(true) })}
                >
                  <ShoppingCart /> {inCart.has(product.id) ? t("In cart") : product.stock === 0 ? t("Sold out") : t("Add to cart")}
                </Button>
                <Button size="icon-sm" variant="outline" aria-label={t("Remove {name}", { name: product.name })} onClick={() => toggle.mutate({ productId: product.id, saved: true })}>
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <RecentlyViewed title={t("Recently viewed")} />
    </div>
  );
}
