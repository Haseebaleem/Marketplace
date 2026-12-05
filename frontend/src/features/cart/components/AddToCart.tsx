"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Minus, Plus, ShoppingCart } from "lucide-react";
import { MAX_CART_QUANTITY } from "@marketplace/shared";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useT } from "@/i18n/I18nProvider";
import { useCart, useCartMutations } from "../hooks/useCart";
import { useCartDrawer } from "../hooks/useCartDrawer";

export function QuantityStepper({ value, min = 1, max, onChange, disabled }: {
  value: number; min?: number; max: number; onChange: (v: number) => void; disabled?: boolean;
}) {
  const t = useT();
  return (
    <div className="flex items-center rounded-lg border bg-card">
      <Button variant="ghost" size="icon-sm" onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label={t("Decrease quantity")}>
        <Minus />
      </Button>
      <span className="num w-9 text-center text-sm font-medium" aria-live="polite">{value}</span>
      <Button variant="ghost" size="icon-sm" onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={t("Increase quantity")}>
        <Plus />
      </Button>
    </div>
  );
}

/** `aside`: shown next to the main button (e.g. the wishlist heart). `onAdded`: e.g. close a quick view before the cart opens. */
export function AddToCart({ productId, stock, aside, onAdded }: { productId: string; stock: number; aside?: ReactNode; onAdded?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useCurrentUser();
  const { cart } = useCart();
  const { add } = useCartMutations();
  const inCart = cart?.items.find((i) => i.productId === productId)?.quantity ?? 0;
  const maxAddable = Math.max(0, Math.min(stock, MAX_CART_QUANTITY) - inCart);
  const [qty, setQty] = useState(1);
  const openCart = useCartDrawer();
  const t = useT();

  if (stock === 0) {
    return (
      <div className="flex gap-2">
        <Button disabled size="lg" className="flex-1">{t("Sold out")}</Button>
        {aside}
      </div>
    );
  }
  if (!isLoading && user && user.role !== "BUYER") {
    return (
      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        {user.role === "SUPPLIER" ? t("You're signed in as a seller. Use a buyer account to shop.") : t("You're signed in as an admin. Use a buyer account to shop.")}
      </p>
    );
  }

  const submit = () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(pathname ?? "/")}`);
      return;
    }
    add.mutate(
      { productId, quantity: qty },
      {
        onSuccess: () => {
          setQty(1);
          onAdded?.();
          openCart(true);
        },
      },
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <QuantityStepper value={qty} max={Math.max(1, maxAddable)} onChange={setQty} />
        <span className="text-sm text-muted-foreground">
          {t("{count} in stock", { count: stock })}{inCart > 0 ? ` · ${t("{count} in your cart", { count: inCart })}` : ""}
        </span>
      </div>
      <div className="flex gap-2">
        <Button size="lg" variant="brand" className="flex-1" onClick={submit} loading={add.isPending} disabled={Boolean(user) && maxAddable === 0}>
          {!add.isPending && <ShoppingCart />}
          {user && maxAddable === 0 ? t("All available stock is in your cart") : t("Add to cart")}
        </Button>
        {aside}
      </div>
    </div>
  );
}
