"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { PackageSearch, Truck } from "lucide-react";
import { thumbUrl, trackOrderSchema, type TrackedOrder, type TrackOrderInput } from "@marketplace/shared";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { assetUrl } from "@/config/env";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { OrderProgress } from "@/features/orders/components/OrderProgress";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { orderStatusLabel } from "@/features/orders/utils/status";
import { cn } from "@/utils/cn";
import { useI18n } from "@/i18n/I18nProvider";
import { supportApi } from "../supportApi";

function Result({ order }: { order: TrackedOrder }) {
  const { t, tp, dateTime } = useI18n();
  const shipments = new Map<string, TrackedOrder["items"]>();
  for (const item of order.items) {
    const key = item.storeName ?? t("Seller");
    shipments.set(key, [...(shipments.get(key) ?? []), item]);
  }
  return (
    <Card className="space-y-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{t("Order")}</p>
          <p className="num text-lg font-semibold">{order.orderNumber}</p>
          <p className="text-xs text-muted-foreground">{t("Placed {date}", { date: dateTime(order.createdAt) })} · {tp(order.itemCount, "{count} item", "{count} items")}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <OrderProgress order={order} />
      <div className="space-y-3">
        <h3 className="font-semibold">{t("Shipments")}</h3>
        {[...shipments.entries()].map(([store, items]) => {
          const shipped = items.every((i) => i.shippedAt);
          const tracking = items.find((i) => i.trackingNumber)?.trackingNumber;
          return (
            <div key={store} className="rounded-xl border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5 text-sm">
                <span className="flex items-center gap-2 font-medium">{t("From {store}", { store })} <OrderStatusBadge status={items[0]!.status} /></span>
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", shipped ? "text-success" : "text-muted-foreground")}>
                  <Truck className="size-3.5" />
                  {shipped ? t("Shipped {date}", { date: dateTime(items[0]!.shippedAt!) }) : t("Not shipped yet")}
                  {tracking && <span className="num rounded bg-card px-1.5 py-0.5 text-foreground ring-1 ring-border">#{tracking}</span>}
                </span>
              </div>
              <ul className="divide-y">
                {items.map((i) => {
                  const src = i.imageUrl ? assetUrl(thumbUrl(i.imageUrl)) : null;
                  return (
                    <li key={i.productName} className="flex items-center gap-3 px-4 py-3">
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted">{src && <Image src={src} alt="" fill sizes="48px" className="object-cover" />}</div>
                      <div className="min-w-0 flex-1 text-sm">
                        {i.productSlug ? <Link href={`/products/${i.productSlug}`} className="line-clamp-1 font-medium hover:underline">{i.productName}</Link> : <p className="line-clamp-1 font-medium">{i.productName}</p>}
                        <p className="text-xs text-muted-foreground">{t("Qty {count}", { count: i.quantity })}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">{t("Full history")}</summary>
        <ol className="mt-3 space-y-2 border-s ps-4">
          {order.timeline.map((step, i) => (
            <li key={i}><span className="font-medium">{t(orderStatusLabel(step.status))}</span> <span className="text-muted-foreground">· {dateTime(step.createdAt)}</span></li>
          ))}
        </ol>
      </details>
    </Card>
  );
}

export function TrackOrderForm() {
  const params = useSearchParams();
  const { user } = useCurrentUser();
  const form = useForm<TrackOrderInput>({
    resolver: zodResolver(trackOrderSchema),
    defaultValues: { orderNumber: params.get("order") ?? "", email: "" },
    values: user?.email ? { orderNumber: params.get("order") ?? "", email: user.email } : undefined,
    resetOptions: { keepDirtyValues: true },
  });
  const track = useMutation({ mutationFn: (v: TrackOrderInput) => supportApi.track(v) });
  const { t } = useI18n();
  const { errors } = form.formState;

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <form onSubmit={form.handleSubmit((v) => track.mutate(v))} noValidate className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <TextField name="orderNumber" label={t("Order number")} register={form.register} error={errors.orderNumber?.message} placeholder={t("e.g. ORD-20261204-A1B2C3")} dir="ltr" autoCapitalize="characters" />
          <TextField name="email" label={t("Email used for the order")} type="email" autoComplete="email" register={form.register} error={errors.email?.message} />
          <Button type="submit" size="lg" loading={track.isPending} className="sm:mb-0"><PackageSearch /> {t("Track")}</Button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("Your order number is in the confirmation email and on your")} <Link href="/orders" className="text-primary hover:underline">{t("orders page")}</Link>.
        </p>
      </Card>
      <ErrorAlert error={track.error} />
      {track.data && <Result order={track.data.order} />}
    </div>
  );
}
