"use client";

import { useState } from "react";
import Link from "next/link";
import type { PayoutLine, PayoutView } from "@marketplace/shared";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useI18n } from "@/i18n/I18nProvider";

/** When a delivered part leaves the return window. */
export const releaseAt = (line: PayoutLine, holdDays: number) =>
  line.date ? new Date(new Date(line.date).getTime() + holdDays * 86_400_000) : null;

/**
 * Store parts behind a balance or a payout. `holdDays` marks delivered
 * parts still inside the return window; `orderHref` links each to its order.
 */
export function PayoutPartsTable({ lines, holdDays, orderHref }: {
  lines: PayoutLine[];
  holdDays?: number;
  orderHref?: (line: PayoutLine) => string;
}) {
  const { t, sar, date } = useI18n();
  const [now] = useState(() => Date.now());
  return (
    <Table>
      <THead>
        <TR>
          <TH>{t("Order part")}</TH>
          <TH>{t("Status")}</TH>
          <TH className="hidden text-end sm:table-cell">{t("Sale")}</TH>
          <TH className="hidden text-end sm:table-cell">{t("Commission")}</TH>
          <TH className="text-end">{t("You receive")}</TH>
        </TR>
      </THead>
      <TBody>
        {lines.map((l) => {
          const release = holdDays !== undefined && l.kind === "credit" ? releaseAt(l, holdDays) : null;
          const held = release !== null && release.getTime() > now;
          return (
            <TR key={`${l.kind}-${l.subOrderId}`}>
              <TD>
                {orderHref ? (
                  <Link href={orderHref(l)} className="num font-medium whitespace-nowrap hover:underline">{l.number}</Link>
                ) : (
                  <span className="num font-medium whitespace-nowrap">{l.number}</span>
                )}
                {l.date && <div className="text-xs text-muted-foreground">{l.kind === "credit" ? t("Delivered {date}", { date: date(l.date) }) : t("Refunded {date}.", { date: date(l.date) })}</div>}
              </TD>
              <TD>
                {l.kind === "debit" ? (
                  <Badge tone="danger">{t("Refunded: taken back")}</Badge>
                ) : held ? (
                  <Badge tone="warning">{t("Return window until {date}", { date: date(release!) })}</Badge>
                ) : (
                  <Badge tone="success">{t("Ready")}</Badge>
                )}
              </TD>
              <TD className="num hidden text-end sm:table-cell"><bdi>{sar(l.gross)}</bdi></TD>
              <TD className="num hidden text-end text-muted-foreground sm:table-cell"><bdi>−{sar(l.commission)}</bdi></TD>
              <TD className={`num text-end font-medium ${l.kind === "debit" ? "text-danger" : ""}`}><bdi>{l.kind === "debit" ? "−" : ""}{sar(l.payout)}</bdi></TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

/** One payout: where it went, the reference, and the parts it covered. */
export function PayoutDetailDialog({ payout, loading, open, onOpenChange, orderHref }: {
  payout: PayoutView | undefined;
  loading: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderHref?: (line: PayoutLine) => string;
}) {
  const { t, sar, dateTime } = useI18n();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" title={payout ? t("Payout {number}", { number: payout.number }) : t("Payout")} description={payout ? dateTime(payout.createdAt) : undefined}>
        {loading || !payout ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <div className="space-y-4">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">{t("Amount sent")}</dt><dd className="num text-lg font-semibold"><bdi>{sar(payout.amount)}</bdi></dd></div>
              <div><dt className="text-xs text-muted-foreground">{t("Bank transfer reference")}</dt><dd className="num font-medium" dir="ltr">{payout.reference}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t("Sent to")}</dt><dd><span className="num" dir="ltr">{payout.iban}</span>{payout.bankName && <span className="text-muted-foreground"> · {payout.bankName}</span>}</dd></div>
              {payout.storeName && <div><dt className="text-xs text-muted-foreground">{t("Store")}</dt><dd>{payout.storeName}</dd></div>}
              {payout.note && <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">{t("Note")}</dt><dd>{payout.note}</dd></div>}
            </dl>
            <dl className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm">
              <div className="flex justify-between"><dt>{t("Sales")}</dt><dd className="num"><bdi>{sar(payout.grossAmount)}</bdi></dd></div>
              <div className="flex justify-between"><dt>{t("Platform commission")}</dt><dd className="num text-danger"><bdi>−{sar(payout.commission)}</bdi></dd></div>
              {Number(payout.deductions) > 0 && (
                <div className="flex justify-between"><dt>{t("Refunds taken back")}</dt><dd className="num text-danger"><bdi>−{sar(payout.deductions)}</bdi></dd></div>
              )}
              <div className="flex justify-between border-t pt-1 font-semibold"><dt>{t("Paid out")}</dt><dd className="num"><bdi>{sar(payout.amount)}</bdi></dd></div>
            </dl>
            {payout.lines && payout.lines.length > 0 && (
              <div className="max-h-72 overflow-y-auto rounded-xl border">
                <PayoutPartsTable lines={payout.lines} orderHref={orderHref} />
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
