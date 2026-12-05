"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Banknote, Copy, Hourglass, Landmark, Wallet } from "lucide-react";
import type { PayoutBalance } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { StatCard } from "@/components/common/StatCard";
import { FormField } from "@/components/forms/FormField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { PayoutDetailDialog } from "@/features/payouts/components/PayoutParts";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const sum = (rows: PayoutBalance[], pick: (b: PayoutBalance) => string) =>
  (rows.reduce((n, b) => n + Math.round(Number(pick(b)) * 100), 0) / 100).toFixed(2);

export default function AdminPayoutsPage() {
  const qc = useQueryClient();
  const { t, tp, sar, date } = useI18n();
  const [paying, setPaying] = useState<PayoutBalance | null>(null);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const balances = useQuery({ queryKey: queryKeys.adminPayouts, queryFn: adminApi.payoutBalances });
  const history = useQuery({ queryKey: queryKeys.adminPayoutHistory({ page }), queryFn: () => adminApi.payoutHistory({ page }), placeholderData: (p) => p });
  const detail = useQuery({ queryKey: queryKeys.adminPayout(openId ?? ""), queryFn: async () => (await adminApi.payout(openId!)).payout, enabled: Boolean(openId) });

  const record = useMutation({
    mutationFn: () => adminApi.recordPayout({ supplierId: paying!.supplierId, reference: reference.trim(), note: note.trim() || undefined }),
    onSuccess: ({ payout }) => {
      toast.success(t("Payout {number} recorded. The seller can see it now.", { number: payout.number }));
      setPaying(null);
      setReference("");
      setNote("");
      void qc.invalidateQueries({ queryKey: queryKeys.adminPayouts });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const rows = balances.data?.balances ?? [];
  const copy = (text: string) => {
    void navigator.clipboard.writeText(text).then(() => toast.success(t("Copied")));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Seller payouts")}
        description={!balances.data ? undefined : balances.data.holdDays === 0
          ? t("Pay each seller for their delivered orders. Send the bank transfer, then record it here.")
          : tp(balances.data.holdDays, "Pay each seller for delivered orders after the {count}-day return window. Send the bank transfer, then record it here.", "Pay each seller for delivered orders after the {count}-day return window. Send the bank transfer, then record it here.")}
      />
      <ErrorAlert error={balances.error} />

      <div className="grid gap-4 sm:grid-cols-3" data-tour="admin-payouts-totals">
        <StatCard label={t("Owed to sellers now")} value={sar(sum(rows, (b) => b.available.amount))} loading={balances.isLoading} icon={Wallet} tone="success" />
        <StatCard label={t("In the return window")} value={sar(sum(rows, (b) => b.held.amount))} loading={balances.isLoading} icon={Hourglass} tone="warning" />
        <StatCard label={t("Paid out so far")} value={sar(sum(rows, (b) => b.paidOutTotal))} loading={balances.isLoading} icon={Banknote} tone="primary" />
      </div>

      <Card data-tour="admin-payouts-balances">
        <CardHeader>
          <CardTitle>{t("Balances by seller")}</CardTitle>
          <CardDescription>{t("What each store is owed after the platform commission, less refunds of orders already paid out.")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {balances.isLoading ? (
            <div className="p-4"><Skeleton className="h-40 w-full" /></div>
          ) : rows.length === 0 ? (
            <div className="p-5"><EmptyState icon={Wallet} title={t("No seller is owed anything yet")} description={t("Balances appear once orders are delivered.")} /></div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>{t("Store")}</TH>
                  <TH className="hidden lg:table-cell">{t("Bank account")}</TH>
                  <TH className="text-end">{t("Ready")}</TH>
                  <TH className="hidden text-end md:table-cell">{t("Held")}</TH>
                  <TH className="hidden text-end md:table-cell">{t("Paid out")}</TH>
                  <TH><span className="sr-only">{t("Actions")}</span></TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((b) => {
                  const ready = Number(b.available.amount) > 0;
                  return (
                    <TR key={b.supplierId}>
                      <TD>
                        <div className="font-medium">{b.storeName}</div>
                        <div className="text-xs text-muted-foreground">{b.lastPayoutAt ? t("Last paid {date}", { date: date(b.lastPayoutAt) }) : t("Never paid")}</div>
                      </TD>
                      <TD className="hidden lg:table-cell">
                        {b.bank ? (
                          <span className="num text-xs" dir="ltr">{b.bank.iban}</span>
                        ) : (
                          <Badge tone="warning">{t("No IBAN yet")}</Badge>
                        )}
                      </TD>
                      <TD className="num text-end">
                        <div className="font-semibold"><bdi>{sar(b.available.amount)}</bdi></div>
                        {Number(b.available.deductions) > 0 && <div className="text-xs text-danger"><bdi>−{sar(b.available.deductions)}</bdi> {t("refunds")}</div>}
                      </TD>
                      <TD className="num hidden text-end text-muted-foreground md:table-cell"><bdi>{sar(b.held.amount)}</bdi></TD>
                      <TD className="num hidden text-end text-muted-foreground md:table-cell"><bdi>{sar(b.paidOutTotal)}</bdi></TD>
                      <TD className="text-end">
                        <Button size="sm" disabled={!ready || !b.bank} onClick={() => setPaying(b)} data-tour="admin-payouts-pay">
                          <Banknote /> {t("Pay")}
                        </Button>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card data-tour="admin-payouts-history">
        <CardHeader><CardTitle>{t("Payout history")}</CardTitle></CardHeader>
        <CardContent className="p-0">
          {history.data && history.data.data.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">{t("No payouts recorded yet.")}</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>{t("Payout")}</TH>
                  <TH>{t("Store")}</TH>
                  <TH className="hidden md:table-cell">{t("Bank transfer reference")}</TH>
                  <TH className="hidden md:table-cell">{t("Recorded by")}</TH>
                  <TH className="text-end">{t("Amount")}</TH>
                </TR>
              </THead>
              <TBody>
                {history.data?.data.map((p) => (
                  <TR key={p.id} className="cursor-pointer" onClick={() => setOpenId(p.id)}>
                    <TD>
                      <button type="button" className="num font-medium hover:underline">{p.number}</button>
                      <div className="num text-xs text-muted-foreground">{date(p.createdAt)}</div>
                    </TD>
                    <TD>{p.storeName}</TD>
                    <TD className="num hidden md:table-cell" dir="ltr">{p.reference}</TD>
                    <TD className="hidden text-muted-foreground md:table-cell">{p.createdBy}</TD>
                    <TD className="num text-end font-semibold"><bdi>{sar(p.amount)}</bdi></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Pagination pagination={history.data?.pagination} onPage={setPage} />

      <Dialog open={Boolean(paying)} onOpenChange={(o) => !o && !record.isPending && setPaying(null)}>
        <DialogContent
          title={t("Pay {store}", { store: paying?.storeName ?? "" })}
          description={t("Send this amount by bank transfer first, then record it with the transfer reference.")}
          locked={record.isPending}
        >
          {paying?.bank && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); record.mutate(); }}>
              <div className="space-y-2 rounded-xl bg-muted/60 p-3 text-sm">
                <div className="flex justify-between"><span>{t("Sales")}</span><span className="num"><bdi>{sar(paying.available.gross)}</bdi></span></div>
                <div className="flex justify-between"><span>{t("Platform commission")}</span><span className="num text-danger"><bdi>−{sar(paying.available.commission)}</bdi></span></div>
                {Number(paying.available.deductions) > 0 && (
                  <div className="flex justify-between"><span>{t("Refunds taken back")}</span><span className="num text-danger"><bdi>−{sar(paying.available.deductions)}</bdi></span></div>
                )}
                <div className="flex justify-between border-t pt-1 text-base font-semibold"><span>{t("Transfer")}</span><span className="num"><bdi>{sar(paying.available.amount)}</bdi></span></div>
              </div>
              <div className="flex items-start justify-between gap-3 rounded-xl border p-3 text-sm">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Landmark className="size-3.5" /> {[paying.bank.bankName, paying.bank.accountHolder].filter(Boolean).join(" · ") || t("Bank account")}</p>
                  <p className="num font-medium break-all" dir="ltr">{paying.bank.iban}</p>
                </div>
                <Button type="button" size="icon" variant="ghost" aria-label={t("Copy IBAN")} onClick={() => copy(paying.bank!.iban)}><Copy /></Button>
              </div>
              <FormField id="po-ref" label={t("Bank transfer reference")}>
                <Input id="po-ref" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} required minLength={3} dir="ltr" placeholder="e.g. FT26340AB12" />
              </FormField>
              <FormField id="po-note" label={t("Note")} optional>
                <Textarea id="po-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setPaying(null)} disabled={record.isPending}>{t("Cancel")}</Button>
                <Button type="submit" loading={record.isPending} disabled={reference.trim().length < 3}>{t("Mark as paid out")}</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <PayoutDetailDialog
        open={Boolean(openId)}
        onOpenChange={(o) => !o && setOpenId(null)}
        payout={detail.data}
        loading={detail.isLoading}
        orderHref={(l) => `/admin/orders/${l.orderId}`}
      />
    </div>
  );
}
