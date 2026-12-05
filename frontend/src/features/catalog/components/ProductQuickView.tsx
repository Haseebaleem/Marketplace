"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Store } from "lucide-react";
import type { ProductCard, ProductImageView } from "@marketplace/shared";
import { vatPortion } from "@marketplace/shared";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { AddToCart } from "@/features/cart/components/AddToCart";
import { StarRating } from "@/features/reviews/components/StarRating";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { useI18n } from "@/i18n/I18nProvider";
import { catalogBrowserApi } from "../services/catalogApi";
import { ProductGallery } from "./ProductGallery";

export const productQuery = (slug: string) => ({
  queryKey: queryKeys.product(slug),
  queryFn: async () => (await catalogBrowserApi.product(slug)).product,
  staleTime: 60_000,
});

/**
 * A product in a dialog, opened by clicking a product card. Shows what the
 * card already knows straight away and fills in the rest when it loads.
 */
export function ProductQuickView({ product, open, onOpenChange }: {
  product: ProductCard;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: detail, isLoading } = useQuery({ ...productQuery(product.slug), enabled: open });
  const { t, tp, money, sar, currency } = useI18n();
  const href = `/products/${product.slug}`;
  const stock = detail?.stock ?? product.stock;
  const rating = Number(detail?.ratingAvg ?? product.ratingAvg);
  const ratingCount = detail?.ratingCount ?? product.ratingCount;
  // Until the detail arrives, the card's cover stands in for the gallery.
  const images: ProductImageView[] = detail?.images.length
    ? detail.images
    : product.coverImage ? [{ id: "cover", url: product.coverImage, order: 0 }] : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        title={product.name}
        description={product.store?.storeName}
        className="max-w-5xl"
      >
        <div className="grid gap-6 md:grid-cols-2 md:gap-8">
          {images.length > 0 ? (
            <ProductGallery images={images} name={product.name} sizes="(min-width: 768px) 520px, 100vw" priority={false} />
          ) : (
            <Skeleton className="aspect-square w-full rounded-2xl" />
          )}

          <div className="space-y-5">
            {product.store && (
              <Link href={`/stores/${product.store.storeSlug}`} onClick={() => onOpenChange(false)} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <Store className="size-4" /> {product.store.storeName}
              </Link>
            )}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {ratingCount > 0 ? (
                <>
                  <StarRating value={rating} size="md" />
                  <span className="num font-medium text-foreground">{rating.toFixed(1)}</span>
                  <span>{tp(ratingCount, "{count} review", "{count} reviews")}</span>
                </>
              ) : (
                <span>{t("No reviews yet")}</span>
              )}
            </div>

            <div className="space-y-1.5 border-y py-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="num text-3xl font-semibold tracking-tight"><bdi>{money(detail?.price ?? product.price)}</bdi></p>
                {stock === 0 ? (
                  <Badge tone="danger">{t("Out of stock")}</Badge>
                ) : stock <= 5 ? (
                  <Badge tone="warning">{t("Only {count} left, order soon", { count: stock })}</Badge>
                ) : (
                  <Badge tone="success">{t("In stock")}</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("Includes VAT of {amount}", { amount: sar(vatPortion(detail?.price ?? product.price)) })}
                {currency !== "SAR" && <> · {t("Charged as {amount}", { amount: sar(detail?.price ?? product.price) })}</>}
              </p>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : (
              detail && <p className="line-clamp-5 text-sm leading-relaxed text-muted-foreground">{detail.description}</p>
            )}

            <AddToCart
              productId={product.id}
              stock={stock}
              onAdded={() => onOpenChange(false)}
              aside={<WishlistButton productId={product.id} productName={product.name} variant="outline" />}
            />

            <ButtonLink href={href} variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              {t("View full details")} <ArrowRight className="rtl:-scale-x-100" />
            </ButtonLink>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
