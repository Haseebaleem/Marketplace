"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CircleX, PackageCheck, Store, Truck } from "lucide-react";
import type { OrderItemView, SubOrderView } from "@marketplace/shared";
import { useI18n } from "@/i18n/I18nProvider";
import { OrderItems } from "./OrderItems";
import { OrderStatusBadge } from "./OrderStatusBadge";

/** "0.1000" → "10%". */
export const percent = (rate: string) => `${Number((Number(rate) * 100).toFixed(2))}%`;

/** What the store sold, the platform's commission and what the store receives. */
export function CommissionBreakdown({ subtotal, commission }: {
  subtotal: string;
  commission: NonNullable<SubOrderView["commission"]>;
}) {
  const { t, sar } = useI18n();
  return (
    <dl className="space-y-1 text-sm" data-tour="commission">
      <div className="flex justify-between gap-3">
        <dt className="text-muted-foreground">{t("Sale (incl. VAT)")}</dt>
        <dd className="num"><bdi>{sar(subtotal)}</bdi></dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-muted-foreground">{t("Platform commission ({rate})", { rate: percent(commission.rate) })}</dt>
        <dd className="num text-danger"><bdi>−{sar(commission.amount)}</bdi></dd>
      </div>
      <div className="flex justify-between gap-3 border-t pt-1 font-semibold">
        <dt>{t("Seller receives")}</dt>
        <dd className="num"><bdi>{sar(commission.payout)}</bdi></dd>
      </div>
    </dl>
  );
}

/** Shipped / delivered / cancelled, with dates and the tracking number. */
function ParcelProgress({ sub }: { sub: SubOrderView }) {
  const { t, date } = useI18n();
  if (sub.status === "CANCELLED" || sub.status === "REFUNDED") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-danger">
        <CircleX className="size-3.5" />
        {sub.status === "CANCELLED"
          ? t("Cancelled {date}. Any payment for it is returned.", { date: date(sub.cancelledAt ?? sub.refundedAt ?? "") })
          : t("Refunded {date}.", { date: date(sub.refundedAt ?? "") })}
      </p>
    );
  }
  if (sub.status === "DELIVERED") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-success">
        <PackageCheck className="size-3.5" /> {t("Delivered {date}", { date: date(sub.deliveredAt ?? "") })}
      </p>
    );
  }
  if (sub.status === "SHIPPED") {
    return (
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-success">
        <Truck className="size-3.5" /> {t("Shipped {date}", { date: date(sub.shippedAt ?? "") })}
        {sub.trackingNumber && <> · <span className="num" dir="ltr">{sub.trackingNumber}</span></>}
      </p>
    );
  }
  return null;
}

/**
 * One store's part of an order: its own number, status, items and total.
 * `actions` holds what the viewer can do with it.
 */
export function StoreParcel({ sub, items, showStore = true, actions }: {
  sub: SubOrderView;
  items: OrderItemView[];
  showStore?: boolean;
  actions?: ReactNode;
}) {
  const { t, sar } = useI18n();
  const closed = sub.status === "CANCELLED" || sub.status === "REFUNDED";
  return (
    <section data-tour="parcel" className="rounded-2xl border bg-card p-4 sm:p-5" aria-label={sub.storeName ?? sub.number}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {showStore && (
            <p className="flex items-center gap-1.5 font-semibold">
              <Store className="size-4 shrink-0 text-primary" />
              {sub.storeSlug ? (
                <Link href={`/stores/${sub.storeSlug}`} className="truncate hover:underline">{sub.storeName}</Link>
              ) : (
                <span className="truncate">{sub.storeName ?? t("Store")}</span>
              )}
            </p>
          )}
          <p className="num text-xs whitespace-nowrap text-muted-foreground">{sub.number}</p>
        </div>
        <OrderStatusBadge status={sub.status} />
      </div>
      <div className="mt-2"><ParcelProgress sub={sub} /></div>
      <div className={closed ? "opacity-60" : undefined}>
        <OrderItems items={items} showStore={false} showShipping={false} />
      </div>
      <div className="mt-1 border-t pt-3">
        {sub.commission ? (
          <CommissionBreakdown subtotal={sub.subtotal} commission={sub.commission} />
        ) : (
          <div className="flex justify-between text-sm font-medium">
            <span>{t("Store total")}</span>
            <span className="num"><bdi>{sar(sub.subtotal)}</bdi></span>
          </div>
        )}
      </div>
      {actions && <div className="mt-3 flex flex-wrap gap-2" data-tour="parcel-actions">{actions}</div>}
    </section>
  );
}
