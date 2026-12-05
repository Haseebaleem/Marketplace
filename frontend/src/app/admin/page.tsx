"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Banknote, Package, Percent, ShoppingBag, Users } from "lucide-react";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { OrdersByStatusChart, RevenueChart } from "@/features/admin/components/AdminCharts";
import { adminApi } from "@/features/admin/services/adminApi";
import { percent } from "@/features/orders/components/StoreParcels";
import { useI18n } from "@/i18n/I18nProvider";

export default function AdminDashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.adminDashboard, queryFn: adminApi.dashboard });
  const { t, sar } = useI18n();
  const awaitingShipment = data ? data.orders.byStatus.PAID + data.orders.byStatus.PROCESSING : 0;

  return (
    <div className="space-y-6">
      <PageHeader title={t("Platform overview")} description={t("Revenue counts paid, processing, shipped and delivered orders, in Saudi riyals including VAT.")} />
      <ErrorAlert error={error} fallback={t("Couldn't load the dashboard.")} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" data-tour="stats">
        <StatCard label={t("Revenue")} icon={Banknote} tone="brand" loading={isLoading}
          value={data ? sar(data.revenue.allTime) : "–"}
          hint={data && t("{amount} in the last 30 days", { amount: sar(data.revenue.last30Days) })} />
        <StatCard label={data ? t("Commission ({rate})", { rate: percent(data.commission.rate) }) : t("Commission")} icon={Percent} tone="success" loading={isLoading}
          value={data ? sar(data.commission.allTime) : "–"}
          hint={data && t("{amount} in the last 30 days", { amount: sar(data.commission.last30Days) })} />
        <StatCard label={t("Orders")} icon={ShoppingBag} tone="primary" loading={isLoading} href="/admin/orders"
          value={data?.orders.total ?? "–"} hint={data && t("{count} awaiting shipment", { count: awaitingShipment })} />
        <StatCard label={t("Users")} icon={Users} tone="neutral" loading={isLoading} href="/admin/users"
          value={data?.users.total ?? "–"}
          hint={data && t("{buyers} buyers · {sellers} sellers · {suspended} suspended", { buyers: data.users.buyers, sellers: data.users.suppliers, suspended: data.users.suspended })} />
        <StatCard label={t("Products")} icon={data?.products.flagged ? AlertTriangle : Package} tone={data?.products.flagged ? "warning" : "success"} loading={isLoading}
          href={data?.products.flagged ? "/admin/products?flagged=true" : "/admin/products"}
          value={data?.products.total ?? "–"} hint={data && t("{live} live · {flagged} flagged", { live: data.products.active, flagged: data.products.flagged })} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card data-tour="revenue-chart">
          <CardHeader>
            <CardTitle>{t("Revenue, last 30 days")}</CardTitle>
            <CardDescription>{t("Daily totals by order date")}</CardDescription>
          </CardHeader>
          <CardContent>{data ? <RevenueChart data={data.revenueByDay} /> : <Skeleton className="h-64 w-full" />}</CardContent>
        </Card>
        <Card data-tour="status-chart">
          <CardHeader>
            <CardTitle>{t("Orders by status")}</CardTitle>
            <CardDescription>{t("All time")}</CardDescription>
          </CardHeader>
          <CardContent>{data ? <OrdersByStatusChart data={data.orders.byStatus} /> : <Skeleton className="h-64 w-full" />}</CardContent>
        </Card>
      </div>

      <Card data-tour="top-sellers">
        <CardHeader>
          <CardTitle>{t("Top sellers")}</CardTitle>
          <CardDescription>{t("By revenue, all time")}</CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {isLoading && <div className="px-5"><Skeleton className="h-32 w-full" /></div>}
          {data && data.topSuppliers.length === 0 && <p className="px-5 pb-3 text-sm text-muted-foreground">{t("No paid orders yet.")}</p>}
          {data && data.topSuppliers.length > 0 && (
            <Table>
              <THead>
                <TR>
                  <TH className="w-10">#</TH>
                  <TH>{t("Store")}</TH>
                  <TH className="text-end">{t("Units sold")}</TH>
                  <TH className="text-end">{t("Revenue")}</TH>
                </TR>
              </THead>
              <TBody>
                {data.topSuppliers.map((s, i) => (
                  <TR key={s.supplierId}>
                    <TD className="num text-muted-foreground">{i + 1}</TD>
                    <TD className="font-medium">{s.storeName}</TD>
                    <TD className="num text-end">{s.unitsSold}</TD>
                    <TD className="num text-end font-medium"><bdi>{sar(s.revenue)}</bdi></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
