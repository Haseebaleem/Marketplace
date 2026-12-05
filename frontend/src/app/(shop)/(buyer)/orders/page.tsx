"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { useBuyerOrders } from "@/features/orders/hooks/useBuyerOrders";
import { ORDER_STATUS_OPTIONS } from "@/features/orders/utils/status";
import { useI18n } from "@/i18n/I18nProvider";

export default function OrdersPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const { data, isLoading, error, refetch } = useBuyerOrders(page, status);
  const { t, tp, money, dateTime } = useI18n();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <PageHeader
        title={t("My orders")}
        description={t("Track payments, shipping and deliveries.")}
        actions={
          <Select
            className="w-48"
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            options={ORDER_STATUS_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
            aria-label={t("Filter by status")}
          />
        }
      />

      <div className="space-y-3">
        <ErrorAlert error={error} fallback={t("Couldn't load your orders.")} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
        {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        {data && data.data.length === 0 && (
          <EmptyState
            icon={Package}
            title={status ? t("No orders with this status") : t("No orders yet")}
            description={status ? t("Try another filter.") : t("When you place an order it will show up here.")}
            action={!status && <ButtonLink href="/products" size="sm">{t("Start shopping")}</ButtonLink>}
          />
        )}
        <ul className="space-y-3">
          {data?.data.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Card className="flex items-center justify-between gap-4 p-4 transition-colors group-hover:border-primary/40">
                  <div className="min-w-0">
                    <p className="num font-medium">{o.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">{dateTime(o.createdAt)} · {tp(o.itemCount, "{count} item", "{count} items")}{o.storeCount > 1 && <> · {tp(o.storeCount, "{count} store", "{count} stores")}</>}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <OrderStatusBadge status={o.status} />
                    <span className="num font-semibold"><bdi>{money(o.totalAmount)}</bdi></span>
                    <ChevronRight className="rtl:-scale-x-100 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
        <Pagination pagination={data?.pagination} onPage={setPage} />
      </div>
    </div>
  );
}
