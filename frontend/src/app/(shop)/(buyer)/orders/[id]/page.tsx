"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, PackageCheck, Star } from "lucide-react";
import type { SubOrderView } from "@marketplace/shared";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressView } from "@/features/orders/components/AddressView";
import { OrderInvoices } from "@/features/invoices/components/OrderInvoices";
import { OrderTotal } from "@/features/orders/components/OrderItems";
import { StoreParcel } from "@/features/orders/components/StoreParcels";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { OrderTimeline } from "@/features/orders/components/OrderTimeline";
import { PaymentForm } from "@/features/orders/components/PaymentForm";
import { OnlinePayment } from "@/features/orders/components/OnlinePayment";
import { usePublicConfig } from "@/features/identity/hooks/usePublicConfig";
import { OrderProgress } from "@/features/orders/components/OrderProgress";
import { useBuyerOrder } from "@/features/orders/hooks/useBuyerOrders";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

/** Time left until `iso`, refreshed every 30s. */
function useCountdown(iso: string | null) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return t("any moment now");
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? t("{h}h {m}m", { h, m }) : t("{m}m", { m });
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { order, isLoading, error, pay, cancel, confirmStore, cancelStore, startPayment, verifyPayment } = useBuyerOrder(id);
  const { t, tp, dateTime, money, sar } = useI18n();
  const config = usePublicConfig().data;
  const countdown = useCountdown(order?.status === "PENDING" ? (order.expiresAt ?? null) : null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [storeToCancel, setStoreToCancel] = useState<SubOrderView | null>(null);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }
  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState title={t("Order not found")} description={errorMessage(error, "This order doesn't exist or isn't yours.")} action={<ButtonLink href="/orders" variant="outline" size="sm">{t("Back to orders")}</ButtonLink>} />
      </div>
    );
  }

  const canCancel = order.status === "PENDING" || order.status === "PAID";
  const openStores = order.subOrders.filter((s) => s.status !== "CANCELLED" && s.status !== "REFUNDED");
  const multiStore = order.subOrders.length > 1;
  const anyDelivered = order.subOrders.some((s) => s.status === "DELIVERED");
  // Stores dropped after payment: their amount went back to the buyer.
  const returned = order.paidAt
    ? order.subOrders
        .filter((s) => s.status === "CANCELLED" || s.status === "REFUNDED")
        .reduce((n, s) => n + Math.round(Number(s.subtotal) * 100), 0)
    : 0;

  const parcelActions = (sub: SubOrderView) => (
    <>
      {sub.status === "SHIPPED" && (
        <Button size="sm" variant="success" loading={confirmStore.isPending && confirmStore.variables === sub.id} onClick={() => confirmStore.mutate(sub.id)}>
          <PackageCheck /> {t("I received this parcel")}
        </Button>
      )}
      {sub.status === "PAID" && order.status !== "PENDING" && openStores.length > 1 && (
        <Button size="sm" variant="outline" disabled={cancelStore.isPending} onClick={() => setStoreToCancel(sub)}>
          {t("Cancel this store's items")}
        </Button>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <Link href="/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("All orders")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("Order")} <span className="num inline-block whitespace-nowrap">{order.orderNumber}</span></h1>
          <p className="text-sm text-muted-foreground">{t("Placed {date}", { date: dateTime(order.createdAt) })}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <Card className="p-5">
        <OrderProgress order={{ status: order.status, timeline: order.statusHistory }} />
      </Card>

      {anyDelivered && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-primary/5 p-4">
          <p className="text-sm"><span className="font-semibold">{t("Everything arrived?")}</span> <span className="text-muted-foreground">{t("Help other shoppers by rating what you bought.")}</span></p>
          <ButtonLink href="/reviews" size="sm"><Star /> {t("Rate your items")}</ButtonLink>
        </div>
      )}

      {order.status === "PENDING" && (
        <Card className="border-warning/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="size-4 text-warning" /> {t("Complete your payment")}</CardTitle>
            <CardDescription>
              {t("Your items are reserved. This order is cancelled automatically if unpaid in {time}.", { time: countdown ?? "" })}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-w-md">
            {!config ? null : config.paymentProvider === "moyasar" ? (
              <Suspense>
                <OnlinePayment order={order} start={startPayment} verify={verifyPayment} />
              </Suspense>
            ) : (
              <PaymentForm amount={money(order.totalAmount)} pending={pay.isPending} onPay={(v) => pay.mutate(v)} />
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader>
            <CardTitle>{multiStore ? tp(order.subOrders.length, "{count} store", "From {count} stores") : t("Items")}</CardTitle>
            {multiStore && (
              <CardDescription>{t("Each store packs and ships its own parcel. Confirm each one when it arrives.")}</CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {order.subOrders.map((sub) => (
              <StoreParcel key={sub.id} sub={sub} items={order.items.filter((i) => i.subOrderId === sub.id)} actions={parcelActions(sub)} />
            ))}
            <OrderTotal amount={order.totalAmount} vat={order.vatAmount} />
            {returned > 0 && (
              <div className="flex justify-between text-sm font-medium text-success">
                <span>{t("Returned to your card")}</span>
                <span className="num"><bdi>{sar((returned / 100).toFixed(2))}</bdi></span>
              </div>
            )}
            {order.paymentRef && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("Payment ref")} <span className="num">{order.paymentRef}</span>
                {order.payments.find((p) => p.status === "PAID" || p.status === "REFUNDED")?.method && ` · ${order.payments.find((p) => p.method)?.method?.toUpperCase()}`}
                {order.paidAt ? ` · ${dateTime(order.paidAt)}` : ""}
              </p>
            )}
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{t("Ship to")}</CardTitle></CardHeader>
            <CardContent><AddressView address={order.shippingAddress} /></CardContent>
          </Card>
          <OrderInvoices orderId={order.id} paid={Boolean(order.paidAt)} />
          {canCancel && (
            <Card>
              <CardContent className="space-y-2 pt-5">
                {canCancel && (
                  <Button variant="outline" className="w-full" disabled={cancel.isPending} onClick={() => setConfirmCancel(true)}>
                    {t("Cancel order")}
                  </Button>
                )}
                {order.status === "PAID" && (
                  <p className="text-xs text-muted-foreground">{t("Paid orders can be cancelled until a seller starts shipping. The full amount goes back to your card.")}</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("History")}</CardTitle></CardHeader>
        <CardContent><OrderTimeline history={order.statusHistory} /></CardContent>
      </Card>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t("Cancel this order?")}
        description={t("Reserved stock will be released. Paid orders are refunded in full.")}
        confirmLabel={t("Cancel order")}
        danger
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate(undefined, { onSettled: () => setConfirmCancel(false) })}
      />
      <ConfirmDialog
        open={storeToCancel !== null}
        onOpenChange={(o) => !o && setStoreToCancel(null)}
        title={t("Cancel the items from {store}?", { store: storeToCancel?.storeName ?? "" })}
        description={t("{amount} goes back to your card. Your other stores' items are not affected.", { amount: storeToCancel ? sar(storeToCancel.subtotal) : "" })}
        confirmLabel={t("Cancel these items")}
        danger
        loading={cancelStore.isPending}
        onConfirm={() => storeToCancel && cancelStore.mutate(storeToCancel.id, { onSettled: () => setStoreToCancel(null) })}
      />
    </div>
  );
}
