"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { supplierApi } from "@/features/supplier/services/supplierApi";
import { useI18n } from "@/i18n/I18nProvider";

const FILTERS = [
  { value: "", label: "All orders" },
  { value: "PAID", label: "Paid: ready to ship" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "PENDING", label: "Awaiting payment" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REFUNDED", label: "Refunded" },
];

function SupplierOrders() {
  const [status, setStatus] = useState(useSearchParams().get("status") ?? "");
  const [page, setPage] = useState(1);
  const { t, tp, sar, dateTime } = useI18n();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.supplierOrders(page, status),
    queryFn: () => supplierApi.orders(page, status || undefined),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Orders")}
        description={t("Orders that include your products. You only see your own items.")}
        actions={<Select className="w-52" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={FILTERS.map((f) => ({ ...f, label: t(f.label) }))} aria-label={t("Filter by status")} />}
      />
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</Card>}
      {data && data.data.length === 0 && (
        <EmptyState icon={ShoppingBag} title={status ? t("No orders with this status") : t("No orders yet")} description={t("Orders appear here as soon as a buyer checks out.")} />
      )}
      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="list">
          <Table>
            <THead>
              <TR>
                <TH>{t("Order")}</TH>
                <TH className="hidden sm:table-cell">{t("Buyer")}</TH>
                <TH className="hidden md:table-cell">{t("Placed")}</TH>
                <TH>{t("Status")}</TH>
                <TH className="text-end">{t("Sale")}</TH>
                <TH className="hidden text-end lg:table-cell">{t("You receive")}</TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((o) => {
                const needsShipping = o.status === "PAID" || o.status === "PROCESSING";
                return (
                  <TR key={o.subOrderId}>
                    <TD>
                      <Link href={`/supplier/orders/${o.id}`} className="num whitespace-nowrap font-medium hover:underline">{o.orderNumber}</Link>
                      <p className="text-xs text-muted-foreground">{tp(o.itemCount, "{count} item", "{count} items")}</p>
                    </TD>
                    <TD className="hidden sm:table-cell">{o.buyer?.name ?? "–"}</TD>
                    <TD className="hidden text-muted-foreground md:table-cell">{dateTime(o.createdAt)}</TD>
                    <TD>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <OrderStatusBadge status={o.status} />
                        {needsShipping && <Badge tone="warning">{t("Ship now")}</Badge>}
                      </div>
                    </TD>
                    <TD className="num text-end font-medium"><bdi>{sar(o.supplierSubtotal)}</bdi></TD>
                    <TD className="num hidden text-end text-success lg:table-cell"><bdi>{sar(o.payoutAmount)}</bdi></TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </div>
  );
}

export default function SupplierOrdersPage() {
  return <Suspense><SupplierOrders /></Suspense>;
}
