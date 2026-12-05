"use client";

import { useState, type MouseEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ShoppingCart } from "lucide-react";
import type { ProductCard as ProductCardData } from "@marketplace/shared";
import { thumbUrl } from "@marketplace/shared";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { assetUrl } from "@/config/env";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useCartMutations } from "@/features/cart/hooks/useCart";
import { useCartDrawer } from "@/features/cart/hooks/useCartDrawer";
import { RatingInline } from "@/features/reviews/components/StarRating";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { ProductQuickView, productQuery } from "./ProductQuickView";

/** Adds one to the cart and opens the cart drawer (guests go to sign in). */
function QuickAdd({ product }: { product: ProductCardData }) {
  const { user } = useCurrentUser();
  const { add } = useCartMutations();
  const openCart = useCartDrawer();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  // Sellers and admins don't shop.
  if (user && user.role !== "BUYER") return null;
  const soldOut = product.stock === 0;

  const onClick = () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname ?? "/")}`);
      return;
    }
    add.mutate({ productId: product.id, quantity: 1 }, { onSuccess: () => openCart(true) });
  };

  return (
    <Button
      size="sm"
      variant="brand"
      className="flex-1 shadow-md"
      disabled={soldOut}
      loading={add.isPending}
      onClick={onClick}
      aria-label={soldOut ? t("Sold out") : t("Add {name} to cart", { name: product.name })}
    >
      {!add.isPending && <ShoppingCart />}
      <span className="max-sm:sr-only">{soldOut ? t("Sold out") : t("Add to cart")}</span>
    </Button>
  );
}

/**
 * `eager`: load the image right away (first row of a grid, above the fold).
 * A plain click opens a quick view; Ctrl/Cmd/middle click still opens the
 * product page in a new tab, and the arrow button opens it here.
 */
export function ProductCard({ product, eager = false }: { product: ProductCardData; eager?: boolean }) {
  const image = product.coverImage ? assetUrl(thumbUrl(product.coverImage)) : null;
  const soldOut = product.stock === 0;
  const href = `/products/${product.slug}`;
  const [quickView, setQuickView] = useState<boolean | null>(null);
  const qc = useQueryClient();
  const { t, money } = useI18n();

  const openQuickView = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setQuickView(true);
  };
  // Start loading the details as soon as the pointer is on the card.
  const prefetch = () => void qc.prefetchQuery(productQuery(product.slug));

  return (
    <div
      onPointerEnter={prefetch}
      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-elev transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {image && (
          <Image
            src={image}
            alt={product.name}
            fill
            loading={eager ? "eager" : "lazy"}
            sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={cn("object-cover transition-transform duration-500 group-hover:scale-105", soldOut && "opacity-60 grayscale")}
          />
        )}
        <div className="absolute start-2 top-2 flex flex-col items-start gap-1">
          {soldOut && <Badge className="bg-card">{t("Sold out")}</Badge>}
          {!soldOut && product.stock <= 5 && <Badge tone="warning" className="bg-card">{t("Only {count} left", { count: product.stock })}</Badge>}
        </div>
        <WishlistButton productId={product.id} productName={product.name} className="absolute end-2 top-2 z-10" />

        {/* Actions: always shown on touch screens, on hover/focus with a mouse. */}
        <div className="absolute inset-x-2 bottom-2 z-10 flex gap-1.5 transition-all duration-200 [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
          <QuickAdd product={product} />
          <ButtonLink href={href} size="icon-sm" variant="outline" className="shrink-0 bg-card/95 shadow-md backdrop-blur" aria-label={t("Open product page")} title={t("Open product page")}>
            <ArrowUpRight className="rtl:-scale-x-100" />
          </ButtonLink>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        {product.store && <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{product.store.storeName}</p>}
        <h3 className="line-clamp-2 text-sm font-medium leading-snug">
          {/* The whole card is clickable through this link's ::after overlay. */}
          <Link href={href} onClick={openQuickView} className="after:absolute after:inset-0 focus-visible:outline-none">
            {product.name}
          </Link>
        </h3>
        <RatingInline avg={product.ratingAvg} count={product.ratingCount} />
        <p className="num mt-auto pt-1 text-base font-semibold"><bdi>{money(product.price)}</bdi></p>
      </div>
      {/* Mounted on first open only, then kept so it can animate closed. */}
      {quickView !== null && <ProductQuickView product={product} open={quickView} onOpenChange={setQuickView} />}
    </div>
  );
}

/** `eagerCount`: how many leading cards are above the fold on desktop. */
export function ProductGrid({ products, eagerCount = 0, columns = 4 }: { products: ProductCardData[]; eagerCount?: number; columns?: 3 | 4 | 5 }) {
  const cols = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-4 xl:grid-cols-5" }[columns];
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4", cols)}>
      {products.map((p, i) => <ProductCard key={p.id} product={p} eager={i < eagerCount} />)}
    </div>
  );
}

/** Horizontal, swipeable row on phones; a normal grid from tablet up. */
export function ProductRail({ products }: { products: ProductCardData[] }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
      {products.map((p) => (
        <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-auto">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}
