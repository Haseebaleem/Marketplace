"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import type { OrderStatus, OrderView } from "@marketplace/shared";
import { ORDER_TRANSITIONS, type PaymentView } from "@marketplace/shared";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { FormField } from "@/components/forms/FormField";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { AddressView } from "@/features/orders/components/AddressView";
import { OrderItems, OrderTotal } from "@/features/orders/components/OrderItems";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { OrderTimeline } from "@/features/orders/components/OrderTimeline";
import { orderStatusLabel } from "@/features/orders/utils/status";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const PAYMENT_STATUS_LABEL: Record<PaymentView["status"], string> = { PENDING: "Pending", PAID: "Paid", FAILED: "Failed", EXPIRED: "Expired", REFUNDED: "Refunded" };

type Action = { kind: "status"; status: OrderStatus } | { kind: "refund" } | null;

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { t, sar, dateTime } = useI18n();
  const key = queryKeys.adminOrder(id);
  const [notes, setNotes] = useState("");
  const [action, setAction] = useState<Action>(null);
  const { data: order, isLoading, error } = useQuery({ queryKey: key, queryFn: async () => (await adminApi.order(id)).order });

  const after = (message: string) => ({
    onSuccess: ({ order: updated }: { order: OrderView }) => {
      qc.setQueryData(key, updated);
      void qc.invalidateQueries({ queryKey: queryKeys.admin });
      setNotes("");
      setAction(null);
      toast.success(message);
    },
    onError: (err: unknown) => toast.error(errorMessage(err)),
  });
  const change = useMutation({
    mutationFn: (status: OrderStatus) => adminApi.setOrderStatus(id, status, notes.trim() || undefined),
    ...after(t("Status updated")),
  });
  const refund = useMutation({ mutationFn: () => adminApi.refundOrder(id, notes.trim() || undefined), ...after(t("Order refunded and stock restored")) });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-80 w-full rounded-xl" /></div>;
  if (error || !order) {
    return <EmptyState title={t("Order not found")} description={errorMessage(error)} action={<ButtonLink href="/admin/orders" size="sm" variant="outline">{t("Back to orders")}</ButtonLink>} />;
  }

  // PAID only comes from the payment flow; REFUNDED has its own button.
  const transitions = ORDER_TRANSITIONS[order.status].filter((s) => s !== "PAID" && s !== "REFUNDED");
  const canRefund = ORDER_TRANSITIONS[order.status].includes("REFUNDED");
  const busy = change.isPending || refund.isPending;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("All orders")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("Order")} <span className="num inline-block whitespace-nowrap">{order.orderNumber}</span></h1>
          <p className="text-sm text-muted-foreground">
            {order.buyer ? `${order.buyer.name} · ${order.buyer.email} · ` : ""}{dateTime(order.createdAt)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {(transitions.length > 0 || canRefund) && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Admin actions")}</CardTitle>
            <CardDescription>{t("Every change is recorded in the order history and the audit log. Cancelling or refunding a paid order refunds the buyer's card through the payment gateway first.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormField id="notes" label={t("Note for the history")} optional hint={t("Emailed to the buyer with the status change.")}>
              <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
            </FormField>
            <div className="flex flex-wrap gap-2">
              {transitions.map((s) => (
                <Button
                  key={s}
                  variant={s === "CANCELLED" ? "outline" : "secondary"}
                  disabled={busy}
                  onClick={() => (s === "CANCELLED" ? setAction({ kind: "status", status: s }) : change.mutate(s))}
                >
                  {t("Mark as {status}", { status: t(orderStatusLabel(s)) })}
                </Button>
              ))}
              {canRefund && <Button variant="danger" disabled={busy} onClick={() => setAction({ kind: "refund" })}>{t("Refund")}</Button>}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader><CardTitle>{t("Items")}</CardTitle></CardHeader>
          <CardContent>
            <OrderItems items={order.items} />
            <OrderTotal amount={order.totalAmount} vat={order.vatAmount} />
            {order.paymentRef && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("Payment ref")} <span className="num">{order.paymentRef}</span>{order.paidAt ? ` · ${dateTime(order.paidAt)}` : ""}
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>{t("Ship to")}</CardTitle></CardHeader>
          <CardContent><AddressView address={order.shippingAddress} /></CardContent>
        </Card>
      </div>

      {order.payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Payment attempts")}</CardTitle>
            <CardDescription>{t("Every checkout started with the payment gateway, newest first.")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {order.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium">
                      <span className="capitalize">{p.provider}</span>
                      {p.method && <span className="text-muted-foreground"> · {p.method.toUpperCase()}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{dateTime(p.createdAt)}{p.failureNote ? ` · ${p.failureNote}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="num"><bdi>{sar(p.amount)}</bdi></span>
                    <Badge tone={p.status === "PAID" ? "success" : p.status === "PENDING" ? "warning" : p.status === "REFUNDED" ? "brand" : "danger"}>{t(PAYMENT_STATUS_LABEL[p.status])}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>{t("History")}</CardTitle></CardHeader>
        <CardContent><OrderTimeline history={order.statusHistory} /></CardContent>
      </Card>

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => !o && setAction(null)}
        title={action?.kind === "refund" ? t("Refund {amount}?", { amount: sar(order.totalAmount) }) : t("Cancel this order?")}
        description={t("Reserved stock is restored and the buyer is notified.")}
        confirmLabel={action?.kind === "refund" ? t("Refund") : t("Cancel order")}
        danger
        loading={busy}
        onConfirm={() => {
          if (action?.kind === "refund") refund.mutate();
          else if (action?.kind === "status") change.mutate(action.status);
        }}
      />
    </div>
  );
}
