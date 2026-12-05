"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, CircleAlert, Hourglass, Landmark, Wallet } from "lucide-react";
import { maskIban } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { PayoutDetailDialog, PayoutPartsTable } from "@/features/payouts/components/PayoutParts";
import { supplierApi } from "@/features/supplier/services/supplierApi";
import { useI18n } from "@/i18n/I18nProvider";

export default function SupplierPayoutsPage() {
  const { t, tp, sar, date } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: queryKeys.supplierPayouts, queryFn: supplierApi.payouts });
  const detail = useQuery({
    queryKey: queryKeys.supplierPayout(openId ?? ""),
    queryFn: async () => (await supplierApi.payout(openId!)).payout,
    enabled: Boolean(openId),
  });
  const b = data?.balance;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Payouts")}
        description={!data ? undefined : data.holdDays === 0
          ? t("Delivered orders are paid to your bank, minus the platform commission.")
          : tp(data.holdDays, "Delivered orders are paid to your bank after a {count}-day return window, minus the platform commission.", "Delivered orders are paid to your bank after a {count}-day return window, minus the platform commission.")}
      />
      <ErrorAlert error={error} />

      {b && !b.bank && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm" data-tour="payouts-bank">
          <span className="flex items-center gap-2"><CircleAlert className="size-4 text-warning" /> {t("Add your IBAN so the marketplace can pay you.")}</span>
          <ButtonLink href="/supplier/store" size="sm"><Landmark /> {t("Add bank account")}</ButtonLink>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3" data-tour="payouts-balance">
        <StatCard label={t("Ready for payout")} value={b ? sar(b.available.amount) : ""} loading={isLoading} icon={Wallet} tone="success"
          hint={b ? tp(b.available.count, "{count} delivered order", "{count} delivered orders") : undefined} />
        <StatCard label={t("In the return window")} value={b ? sar(b.held.amount) : ""} loading={isLoading} icon={Hourglass} tone="warning"
          hint={b?.held.nextReleaseAt ? t("Next one ready {date}", { date: date(b.held.nextReleaseAt) }) : undefined} />
        <StatCard label={t("Paid out so far")} value={b ? sar(b.paidOutTotal) : ""} loading={isLoading} icon={Banknote} tone="primary"
          hint={b?.bank ? <span dir="ltr" className="num">{maskIban(b.bank.iban)}</span> : undefined} />
      </div>

      <Card data-tour="payouts-upcoming">
        <CardHeader>
          <CardTitle>{t("Coming up")}</CardTitle>
          <CardDescription>{t("Delivered orders not paid out yet, and refunds that will be taken from your next payout.")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4"><Skeleton className="h-32 w-full" /></div>
          ) : data && data.upcoming.length > 0 ? (
            <PayoutPartsTable lines={data.upcoming} holdDays={data.holdDays} orderHref={(l) => `/supplier/orders/${l.orderId}`} />
          ) : (
            <p className="px-5 pb-5 text-sm text-muted-foreground">{t("Nothing waiting. Orders show up here once the buyer has them.")}</p>
          )}
        </CardContent>
      </Card>

      <Card data-tour="payouts-history">
        <CardHeader><CardTitle>{t("Payout history")}</CardTitle></CardHeader>
        <CardContent className="p-0">
          {data && data.payouts.length === 0 ? (
            <div className="p-5"><EmptyState icon={Banknote} title={t("No payouts yet")} description={t("Your first payout appears here once the marketplace sends it.")} /></div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>{t("Payout")}</TH>
                  <TH>{t("Date")}</TH>
                  <TH className="hidden md:table-cell">{t("Bank transfer reference")}</TH>
                  <TH className="text-end">{t("Amount")}</TH>
                </TR>
              </THead>
              <TBody>
                {data?.payouts.map((p) => (
                  <TR key={p.id} className="cursor-pointer" onClick={() => setOpenId(p.id)}>
                    <TD><button type="button" className="num font-medium hover:underline">{p.number}</button></TD>
                    <TD className="num whitespace-nowrap text-muted-foreground">{date(p.createdAt)}</TD>
                    <TD className="num hidden md:table-cell" dir="ltr">{p.reference}</TD>
                    <TD className="num text-end font-semibold"><bdi>{sar(p.amount)}</bdi></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PayoutDetailDialog
        open={Boolean(openId)}
        onOpenChange={(o) => !o && setOpenId(null)}
        payout={detail.data}
        loading={detail.isLoading}
        orderHref={(l) => `/supplier/orders/${l.orderId}`}
      />
    </div>
  );
}
