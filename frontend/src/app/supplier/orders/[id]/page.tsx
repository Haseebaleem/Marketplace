"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Clock, Truck } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { FormField } from "@/components/forms/FormField";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { AddressView } from "@/features/orders/components/AddressView";
import { OrderItems, OrderTotal } from "@/features/orders/components/OrderItems";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { OrderTimeline } from "@/features/orders/components/OrderTimeline";
import { supplierApi } from "@/features/supplier/services/supplierApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

export default function SupplierOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { t, tp, dateTime } = useI18n();
  const key = queryKeys.supplierOrder(id);
  const [tracking, setTracking] = useState("");
  const { data: order, isLoading, error } = useQuery({ queryKey: key, queryFn: async () => (await supplierApi.order(id)).order });

  const ship = useMutation({
    mutationFn: () => supplierApi.ship(id, tracking.trim() || undefined),
    onSuccess: ({ order: updated }) => {
      qc.setQueryData(key, updated);
      void qc.invalidateQueries({ queryKey: queryKeys.supplier });
      setTracking("");
      toast.success(t("Marked as shipped"));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-72 w-full rounded-xl" /></div>;
  }
  if (error || !order) {
    return <EmptyState title={t("Order not found")} description={errorMessage(error)} action={<ButtonLink href="/supplier/orders" size="sm" variant="outline">{t("Back to orders")}</ButtonLink>} />;
  }

  const unshipped = order.items.filter((i) => !i.shippedAt);
  const canShip = (order.status === "PAID" || order.status === "PROCESSING") && unshipped.length > 0;
  const yourTotal = order.items.reduce((sum, i) => sum + Number(i.lineTotal), 0).toFixed(2);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/supplier/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("Orders")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("Order")} <span className="num inline-block whitespace-nowrap">{order.orderNumber}</span></h1>
          <p className="text-sm text-muted-foreground">
            {order.buyer ? t("Placed {date} by {name}", { date: dateTime(order.createdAt), name: order.buyer.name }) : t("Placed {date}", { date: dateTime(order.createdAt) })}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {canShip && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Truck className="size-4 text-primary" /> {t("Ready to ship")}</CardTitle>
            <CardDescription>{tp(unshipped.length, "This marks your {count} remaining item as sent. Other sellers ship their own items.", "This marks your {count} remaining items as sent. Other sellers ship their own items.")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => { e.preventDefault(); ship.mutate(); }} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <FormField id="tracking" label={t("Tracking number")} optional className="flex-1">
                <Input id="tracking" value={tracking} maxLength={100} onChange={(e) => setTracking(e.target.value)} placeholder={t("e.g. {example}", { example: "SMSA 290123456789" })} dir="ltr" />
              </FormField>
              <Button type="submit" loading={ship.isPending}>{tp(unshipped.length, "Mark {count} item shipped", "Mark {count} items shipped")}</Button>
            </form>
          </CardContent>
        </Card>
      )}
      {order.status === "PENDING" && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <Clock className="size-4 text-warning" />
          {t("The buyer hasn't paid yet. Don't ship until the order shows as Paid.")}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader><CardTitle>{t("Your items")}</CardTitle></CardHeader>
          <CardContent>
            <OrderItems items={order.items} showStore={false} />
            <OrderTotal label={t("Your share")} amount={yourTotal} />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>{t("Ship to")}</CardTitle></CardHeader>
          <CardContent><AddressView address={order.shippingAddress} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>{t("History")}</CardTitle></CardHeader>
        <CardContent><OrderTimeline history={order.statusHistory} /></CardContent>
      </Card>
    </div>
  );
}
