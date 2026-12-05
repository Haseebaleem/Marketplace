"use client";

import Image from "next/image";
import Link from "next/link";
import { Truck } from "lucide-react";
import type { OrderItemView } from "@marketplace/shared";
import { thumbUrl } from "@marketplace/shared";
import { assetUrl } from "@/config/env";
import { useI18n } from "@/i18n/I18nProvider";

export function OrderItems({ items, linkProducts = true, showStore = true, showShipping = true }: {
  items: OrderItemView[]; linkProducts?: boolean; showStore?: boolean; showShipping?: boolean;
}) {
  const { t, money, date } = useI18n();
  return (
    <ul className="divide-y">
      {items.map((item) => {
        const img = item.imageUrl ? assetUrl(thumbUrl(item.imageUrl)) : null;
        return (
          <li key={item.id} className="flex gap-3 py-3">
            <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-muted">
              {img && <Image src={img} alt="" fill sizes="56px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {linkProducts && item.productSlug ? (
                  <Link href={`/products/${item.productSlug}`} className="hover:underline">{item.productName}</Link>
                ) : (
                  item.productName
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                <span className="num">{item.quantity} × <bdi>{money(item.productPrice)}</bdi></span>
                {showStore && item.storeName ? ` · ${item.storeName}` : ""}
              </p>
              {showShipping && item.shippedAt && (
                <p className="mt-1 flex items-center gap-1 text-xs text-success">
                  <Truck className="size-3" /> {t("Shipped {date}", { date: date(item.shippedAt) })}
                  {item.trackingNumber ? ` · ${item.trackingNumber}` : ""}
                </p>
              )}
            </div>
            <p className="num text-sm font-medium"><bdi>{money(item.lineTotal)}</bdi></p>
          </li>
        );
      })}
    </ul>
  );
}

/** Order total, charged in SAR, with the VAT it includes. */
export function OrderTotal({ label, amount, vat }: { label?: string; amount: string; vat?: string }) {
  const { t, money, sar, currency } = useI18n();
  return (
    <div className="mt-3 space-y-1 border-t pt-3">
      <div className="flex justify-between font-semibold">
        <span>{label ?? t("Total")}</span>
        <span className="num"><bdi>{sar(amount)}</bdi></span>
      </div>
      {currency !== "SAR" && (
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{t("Approximately")}</span>
          <span className="num"><bdi>{money(amount)}</bdi></span>
        </div>
      )}
      {vat && (
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{t("Includes VAT (15%)")}</span>
          <span className="num"><bdi>{sar(vat)}</bdi></span>
        </div>
      )}
    </div>
  );
}
