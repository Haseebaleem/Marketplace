"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Clock, PackageOpen, Truck } from "lucide-react";
import type { OrderView } from "@marketplace/shared";
import { CANCELLABLE_STATUSES } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { FormField } from "@/components/forms/FormField";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/constants/query-keys";
import { AddressView } from "@/features/orders/components/AddressView";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { OrderTimeline } from "@/features/orders/components/OrderTimeline";
import { StoreParcel } from "@/features/orders/components/StoreParcels";
import { supplierApi } from "@/features/supplier/services/supplierApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

export default function SupplierOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { t, tp, dateTime, sar } = useI18n();
  const key = queryKeys.supplierOrder(id);
  const [tracking, setTracking] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { data: order, isLoading, error } = useQuery({ queryKey: key, queryFn: async () => (await supplierApi.order(id)).order });

  const done = (message: string) => ({
    onSuccess: ({ order: updated }: { order: OrderView }) => {
      qc.setQueryData(key, updated);
      void qc.invalidateQueries({ queryKey: queryKeys.supplier });
      toast.success(t(message));
    },
    onError: (err: unknown) => toast.error(errorMessage(err)),
  });
  const process = useMutation({ mutationFn: () => supplierApi.process(id), ...done("Marked as preparing") });
  const ship = useMutation({
    mutationFn: () => supplierApi.ship(id, tracking.trim() || undefined),
    ...done("Marked as shipped"),
    onSettled: () => setTracking(""),
  });
  const cancel = useMutation({
    mutationFn: () => supplierApi.cancel(id, reason.trim()),
    ...done("Your part of the order was cancelled and the buyer refunded"),
    onSettled: () => {
      setCancelOpen(false);
      setReason("");
    },
  });

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-72 w-full rounded-xl" /></div>;
  }
  if (error || !order) {
    return <EmptyState title={t("Order not found")} description={errorMessage(error)} action={<ButtonLink href="/supplier/orders" size="sm" variant="outline">{t("Back to orders")}</ButtonLink>} />;
  }

  // A seller's view of the order is their own part: one sub-order.
  const sub = order.subOrders[0]!;
  const canShip = sub.status === "PAID" || sub.status === "PROCESSING";
  const canCancel = sub.status !== "PENDING" && CANCELLABLE_STATUSES.includes(sub.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/supplier/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("Orders")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("Order")} <span className="num inline-block whitespace-nowrap">{order.orderNumber}</span></h1>
          <p className="text-sm text-muted-foreground">{t("Placed {date}", { date: dateTime(order.createdAt) })}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {canShip && (
        <Card className="border-primary/40" data-tour="ship-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Truck className="size-4 text-primary" /> {t("Ready to ship")}</CardTitle>
            <CardDescription>
              {tp(order.items.length, "Ship your {count} item in one parcel. The buyer's other stores ship their own.", "Ship your {count} items in one parcel. The buyer's other stores ship their own.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {sub.status === "PAID" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 p-3 text-sm">
                <span className="text-muted-foreground">{t("Packing it now? Let the buyer know you've started.")}</span>
                <Button size="sm" variant="secondary" data-tour="start-preparing" loading={process.isPending} onClick={() => process.mutate()}>
                  <PackageOpen /> {t("Start preparing")}
                </Button>
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); ship.mutate(); }} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <FormField id="tracking" label={t("Tracking number")} optional className="flex-1">
                <Input id="tracking" value={tracking} maxLength={100} onChange={(e) => setTracking(e.target.value)} placeholder={t("e.g. {example}", { example: "SMSA 290123456789" })} dir="ltr" />
              </FormField>
              <Button type="submit" data-tour="mark-shipped" loading={ship.isPending}>{t("Mark as shipped")}</Button>
            </form>
          </CardContent>
        </Card>
      )}
      {sub.status === "PENDING" && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <Clock className="size-4 text-warning" />
          {t("The buyer hasn't paid yet. Don't ship until the order shows as Paid.")}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="space-y-3">
          <StoreParcel sub={sub} items={order.items} showStore={false} />
          {canCancel && (
            <p className="text-sm text-muted-foreground" data-tour="cancel-part">
              {t("Can't send these items?")}{" "}
              <button type="button" className="font-medium text-danger hover:underline" onClick={() => setCancelOpen(true)}>
                {t("Cancel your part of the order")}
              </button>
            </p>
          )}
        </div>
        <Card className="h-fit" data-tour="ship-to">
          <CardHeader><CardTitle>{t("Ship to")}</CardTitle></CardHeader>
          <CardContent><AddressView address={order.shippingAddress} /></CardContent>
        </Card>
      </div>

      <Card data-tour="history">
        <CardHeader><CardTitle>{t("History")}</CardTitle></CardHeader>
        <CardContent><OrderTimeline history={order.statusHistory} /></CardContent>
      </Card>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent
          title={t("Cancel your part of this order?")}
          description={t("The buyer gets {amount} back and your stock is restored. Their other stores carry on.", { amount: sar(sub.subtotal) })}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              cancel.mutate();
            }}
          >
            <FormField id="reason" label={t("Reason (the buyer sees this)")}>
              <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} placeholder={t("e.g. {example}", { example: t("Out of stock") })} required minLength={3} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelOpen(false)}>{t("Keep it")}</Button>
              <Button type="submit" variant="danger" loading={cancel.isPending} disabled={reason.trim().length < 3}>{t("Cancel and refund")}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
