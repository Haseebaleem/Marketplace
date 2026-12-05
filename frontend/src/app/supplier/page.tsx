"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Boxes, ListChecks, PackageOpen, Plus, ShoppingBag, Wallet } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { percent } from "@/features/orders/components/StoreParcels";
import { supplierApi } from "@/features/supplier/services/supplierApi";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useI18n } from "@/i18n/I18nProvider";

export default function SupplierDashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.supplierDashboard, queryFn: supplierApi.dashboard });
  const { user } = useCurrentUser();
  const { t, tp, sar, date } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Dashboard")}
        description={t("Your store at a glance.")}
        actions={<ButtonLink href="/supplier/products/new" variant="brand"><Plus /> {t("New product")}</ButtonLink>}
      />
      {user && !user.identityVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4">
          <div className="flex items-start gap-3">
            <BadgeCheck className="mt-0.5 size-5 shrink-0 text-warning" />
            <div>
              <p className="font-semibold">{t("Verify your identity to start selling")}</p>
              <p className="text-sm text-muted-foreground">{t("Saudi e-commerce rules require sellers to verify with Nafath before listing products. It takes about a minute.")}</p>
            </div>
          </div>
          <ButtonLink href="/supplier/verification" size="sm">{t("Verify with Nafath")}</ButtonLink>
        </div>
      )}
      <ErrorAlert error={error} fallback={t("Couldn't load the dashboard.")} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="stats">
        <StatCard label={t("Products")} icon={Boxes} tone="primary" loading={isLoading} value={data?.totalProducts ?? "–"} hint={data && t("{count} listed", { count: data.activeProducts })} href="/supplier/products" />
        <StatCard label={t("Orders")} icon={ListChecks} tone="neutral" loading={isLoading} value={data?.totalOrders ?? "–"} href="/supplier/orders" />
        <StatCard label={t("Waiting to ship")} icon={PackageOpen} tone={data?.pendingShipments ? "warning" : "success"} loading={isLoading} value={data?.pendingShipments ?? "–"} hint={t("Paid orders waiting on you")} href="/supplier/orders?status=PAID" />
        <StatCard label={t("Revenue")} icon={Wallet} tone="brand" loading={isLoading} value={data ? sar(data.revenue.allTime) : "–"} hint={data && t("{amount} in the last 30 days", { amount: sar(data.revenue.last30Days) })} />
      </div>

      <Card data-tour="earnings">
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
          <CardTitle>{t("Earnings")}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {data ? t("After the {rate} platform commission. Paid out once the buyer has the parcel.", { rate: percent(data.earnings.commissionRate) }) : "\u00a0"}
          </p>
          </div>
          <Link href="/supplier/payouts" className="text-sm text-primary hover:underline">{t("Payouts")}</Link>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {(["earned", "pending"] as const).map((k) => (
            <div key={k} className="rounded-xl border p-4">
              <p className="text-sm font-medium text-muted-foreground">{k === "earned" ? t("Earned (delivered)") : t("On the way (paid, not delivered)")}</p>
              {isLoading || !data ? (
                <Skeleton className="mt-2 h-8 w-32" />
              ) : (
                <>
                  <p className={`num mt-1 text-2xl font-semibold ${k === "earned" ? "text-success" : ""}`}><bdi>{sar(data.earnings[k].payout)}</bdi></p>
                  <p className="num mt-1 text-xs text-muted-foreground">
                    {t("{gross} sales − {commission} commission", { gross: sar(data.earnings[k].gross), commission: sar(data.earnings[k].commission) })}
                  </p>
                </>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card data-tour="recent-orders">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t("Recent orders")}</CardTitle>
          <Link href="/supplier/orders" className="text-sm text-primary hover:underline">{t("View all")}</Link>
        </CardHeader>
        <CardContent>
          {isLoading && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>}
          {data && data.recentOrders.length === 0 && (
            <EmptyState icon={ShoppingBag} title={t("No orders yet")} description={t("Orders show up here once buyers start checking out.")} />
          )}
          {data && data.recentOrders.length > 0 && (
            <ul className="divide-y">
              {data.recentOrders.map((o) => {
                const shipped = o.items.filter((i) => i.shippedAt).length;
                return (
                  <li key={o.orderNumber}>
                    <Link href={`/supplier/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 hover:opacity-80">
                      <div className="min-w-0">
                        <p className="num text-sm font-medium">{o.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {tp(o.items.length, "{count} item", "{count} items")} · {t("{shipped}/{total} shipped", { shipped, total: o.items.length })} · {date(o.createdAt)}
                        </p>
                      </div>
                      <OrderStatusBadge status={o.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
