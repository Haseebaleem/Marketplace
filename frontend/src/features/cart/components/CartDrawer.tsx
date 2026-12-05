"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as Drawer } from "@base-ui/react/dialog";
import { AlertTriangle, ArrowRight, ShoppingBag, Trash2, X } from "lucide-react";
import type { CartItemIssue } from "@marketplace/shared";
import { thumbUrl, vatPortion } from "@marketplace/shared";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { assetUrl } from "@/config/env";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useI18n } from "@/i18n/I18nProvider";
import { useUiStore } from "@/store/ui.store";
import { cn } from "@/utils/cn";
import { useCart, useCartMutations } from "../hooks/useCart";
import { QuantityStepper } from "./AddToCart";

const ISSUE_TEXT: Record<CartItemIssue, string> = {
  UNAVAILABLE: "No longer available. Remove it to check out.",
  SUPPLIER_SUSPENDED: "This seller is unavailable. Remove it to check out.",
  OUT_OF_STOCK: "Out of stock. Remove it to check out.",
  INSUFFICIENT_STOCK: "Not enough stock. Lower the quantity.",
};

/**
 * The cart, as a panel that slides in from the end side (right in English,
 * left in Arabic). There is no separate cart page.
 */
export function CartDrawer() {
  const open = useUiStore((s) => s.cartOpen);
  const setOpen = useUiStore((s) => s.setCartOpen);
  const { t } = useI18n();

  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Drawer.Popup
          className={cn(
            "fixed inset-y-0 end-0 z-50 flex w-full flex-col bg-background shadow-2xl outline-none sm:max-w-md",
            "transition-transform duration-200 ease-out",
            "data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full",
            "rtl:data-[ending-style]:-translate-x-full rtl:data-[starting-style]:-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
            <Drawer.Title className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <ShoppingBag className="size-4" /> {t("Cart")}
            </Drawer.Title>
            <Drawer.Close className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={t("Close")}>
              <X className="size-5" />
            </Drawer.Close>
          </div>
          <CartBody onNavigate={() => setOpen(false)} />
        </Drawer.Popup>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function CartBody({ onNavigate }: { onNavigate: () => void }) {
  const { user, isLoading: userLoading } = useCurrentUser();
  const { cart, isLoading, error, refetch } = useCart();
  const { update, remove, clear } = useCartMutations();
  const [confirmClear, setConfirmClear] = useState(false);
  const pathname = usePathname();
  const busy = update.isPending || remove.isPending || clear.isPending;
  const { t, tp, money, sar, currency } = useI18n();

  if (!userLoading && !user) {
    return (
      <Centered>
        <ShoppingBag className="size-10 text-muted-foreground" />
        <p className="font-medium">{t("Sign in to see your cart")}</p>
        <ButtonLink href={`/login?next=${encodeURIComponent(pathname ?? "/")}`} size="sm" variant="brand" onClick={onNavigate}>{t("Sign in")}</ButtonLink>
      </Centered>
    );
  }
  if (error && !cart) {
    return (
      <div className="p-5">
        <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
      </div>
    );
  }
  if (userLoading || isLoading || !cart) {
    return (
      <div className="space-y-3 p-5">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
      </div>
    );
  }
  if (cart.items.length === 0) {
    return (
      <Centered>
        <ShoppingBag className="size-10 text-muted-foreground" />
        <p className="font-medium">{t("Your cart is empty")}</p>
        <p className="text-sm text-muted-foreground">{t("Find something you like and it will show up here.")}</p>
        <ButtonLink href="/products" size="sm" onClick={onNavigate}>{t("Browse products")}</ButtonLink>
      </Centered>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between px-5 pt-3 text-sm text-muted-foreground">
        <span>{tp(cart.itemCount, "{count} item", "{count} items")}</span>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmClear(true)}>{t("Clear cart")}</Button>
      </div>

      <ul className="min-h-0 flex-1 divide-y overflow-y-auto px-5">
        {cart.items.map((item) => {
          const img = item.product.coverImage ? assetUrl(thumbUrl(item.product.coverImage)) : null;
          const maxQty = Math.max(1, Math.min(item.product.stock, 99));
          return (
            <li key={item.id} className={cn("flex gap-3 py-4", item.issue && "rounded-lg bg-warning/5")}>
              <Link href={`/products/${item.product.slug}`} onClick={onNavigate} className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                {img && <Image src={img} alt="" fill sizes="80px" className="object-cover" />}
              </Link>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/products/${item.product.slug}`} onClick={onNavigate} className="line-clamp-2 text-sm font-medium hover:underline">
                    {item.product.name}
                  </Link>
                  <p className="num shrink-0 text-sm font-semibold"><bdi>{money(item.lineTotal)}</bdi></p>
                </div>
                {item.product.store && <p className="text-xs text-muted-foreground">{item.product.store.storeName}</p>}
                {item.issue && (
                  <p className="flex items-center gap-1 text-xs text-warning">
                    <AlertTriangle className="size-3 shrink-0" />
                    {t(ISSUE_TEXT[item.issue])}
                    {item.issue === "INSUFFICIENT_STOCK" && ` (${t("{count} left", { count: item.product.stock })})`}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <QuantityStepper
                    value={item.quantity}
                    max={item.issue ? item.quantity : maxQty}
                    disabled={busy}
                    onChange={(quantity) => update.mutate({ productId: item.productId, quantity })}
                  />
                  {item.issue === "INSUFFICIENT_STOCK" && item.product.stock > 0 && (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => update.mutate({ productId: item.productId, quantity: item.product.stock })}>
                      {t("Set to {count}", { count: item.product.stock })}
                    </Button>
                  )}
                  <Button variant="ghost" size="icon-sm" className="ms-auto text-muted-foreground" disabled={busy} onClick={() => remove.mutate(item.productId)} aria-label={t("Remove")}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="space-y-3 border-t bg-sidebar/50 px-5 py-4 text-sm">
        <div className="flex justify-between text-muted-foreground"><span>{t("Shipping")}</span><span>{t("Free")}</span></div>
        <div className="flex justify-between text-base font-semibold"><span>{t("Total")}</span><span className="num"><bdi>{sar(cart.subtotal)}</bdi></span></div>
        <div className="flex justify-between text-xs text-muted-foreground"><span>{t("Includes VAT (15%)")}</span><span className="num"><bdi>{sar(vatPortion(cart.subtotal))}</bdi></span></div>
        {currency !== "SAR" && <p className="text-xs text-muted-foreground">{t("Prices in USD are approximate. You always pay in Saudi riyals.")}</p>}
        {cart.hasIssues && <p className="text-xs text-warning">{t("Fix the highlighted items before checking out.")}</p>}
        {cart.hasIssues || busy ? (
          <Button size="lg" className="w-full" variant="brand" disabled>{t("Checkout")}</Button>
        ) : (
          <ButtonLink href="/checkout" size="lg" variant="brand" className="w-full" onClick={onNavigate}>
            {t("Checkout")} <ArrowRight className="rtl:-scale-x-100" />
          </ButtonLink>
        )}
        <Drawer.Close render={<Button variant="ghost" size="sm" className="w-full" />}>{t("Continue shopping")}</Drawer.Close>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title={t("Clear your cart?")}
        description={t("Every item will be removed. This can't be undone.")}
        confirmLabel={t("Clear cart")}
        danger
        loading={clear.isPending}
        onConfirm={() => clear.mutate(undefined, { onSuccess: () => setConfirmClear(false) })}
      />
    </>
  );
}

const Centered = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">{children}</div>
);
