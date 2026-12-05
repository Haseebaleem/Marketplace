"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { SearchForm } from "@/features/admin/components/SearchForm";
import { adminApi } from "@/features/admin/services/adminApi";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { ORDER_STATUS_OPTIONS } from "@/features/orders/utils/status";
import { useI18n } from "@/i18n/I18nProvider";

export default function AdminOrdersPage() {
  const [filters, setFilters] = useState({ page: 1, status: "", search: "" });
  const { t, tp, sar, dateTime } = useI18n();
  const update = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.adminOrders(filters),
    queryFn: () => adminApi.orders(filters),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("Orders")} description={t("Every order on the platform. Open one to change its status or refund it.")} />
      <div className="flex flex-wrap gap-3" data-tour="filters">
        <SearchForm placeholder={t("Order number or buyer email…")} onSearch={(search) => update({ search })} />
        <Select className="w-48" value={filters.status} onChange={(status) => update({ status })} options={ORDER_STATUS_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Status")} />
      </div>
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</Card>}
      {data && data.data.length === 0 && <EmptyState icon={ShoppingBag} title={t("No orders match")} />}
      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="list">
          <Table>
            <THead>
              <TR>
                <TH>{t("Order")}</TH>
                <TH className="hidden sm:table-cell">{t("Buyer")}</TH>
                <TH className="hidden md:table-cell">{t("Placed")}</TH>
                <TH>{t("Status")}</TH>
                <TH className="text-end">{t("Total")}</TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((o) => (
                <TR key={o.id}>
                  <TD>
                    <Link href={`/admin/orders/${o.id}`} className="num whitespace-nowrap font-medium hover:underline">{o.orderNumber}</Link>
                    <p className="text-xs text-muted-foreground">{tp(o.itemCount, "{count} item", "{count} items")}{o.storeCount > 1 && <> · {tp(o.storeCount, "{count} store", "{count} stores")}</>}</p>
                  </TD>
                  <TD className="hidden sm:table-cell">
                    <div>{o.buyer?.name ?? "–"}</div>
                    <div className="text-xs text-muted-foreground">{o.buyer?.email}</div>
                  </TD>
                  <TD className="hidden text-muted-foreground md:table-cell">{dateTime(o.createdAt)}</TD>
                  <TD><OrderStatusBadge status={o.status} /></TD>
                  <TD className="num text-end font-medium"><bdi>{sar(o.totalAmount)}</bdi></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
    </div>
  );
}
