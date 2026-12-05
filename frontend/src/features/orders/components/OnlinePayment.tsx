"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Lock, ShieldCheck } from "lucide-react";
import type { OrderView } from "@marketplace/shared";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";

const METHODS = ["mada", "VISA", "Mastercard", "Apple Pay", "STC Pay"];

/**
 * Moyasar hosted checkout: the buyer pays on Moyasar's page (card details
 * never touch our servers) and comes back to this order, which is then
 * confirmed by the API asking Moyasar directly.
 */
export function OnlinePayment({ order, start, verify }: {
  order: OrderView;
  start: { mutate: () => void; isPending: boolean; isSuccess: boolean };
  verify: { mutate: () => void; isPending: boolean };
}) {
  const { t, sar } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const returned = params.get("payment") === "return" || params.has("id");
  const verified = useRef(false);

  // Back from Moyasar: check once, then tidy the URL.
  useEffect(() => {
    if (!returned || verified.current) return;
    verified.current = true;
    verify.mutate();
    router.replace(`/orders/${order.id}`, { scroll: false });
  }, [returned, verify, router, order.id]);

  const lastFailure = order.payments.find((p) => p.status === "FAILED");
  const pending = order.payments.some((p) => p.status === "PENDING");

  return (
    <div className="space-y-4">
      {lastFailure && (
        <p className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            {t("Your last payment attempt didn't go through.")}
            {lastFailure.failureNote ? ` (${lastFailure.failureNote})` : ""} {t("You can try again with the same or another card.")}
          </span>
        </p>
      )}
      <Button size="lg" variant="brand" className="w-full" loading={start.isPending || start.isSuccess || verify.isPending} onClick={() => start.mutate()}>
        {!(start.isPending || start.isSuccess) && <Lock />} {t("Pay {amount} securely", { amount: sar(order.totalAmount) })}
      </Button>
      {pending && (
        <Button variant="ghost" size="sm" className="w-full" loading={verify.isPending} onClick={() => verify.mutate()}>
          {t("Already paid? Check payment status")}
        </Button>
      )}
      <div className="flex flex-wrap items-center justify-center gap-1.5" aria-label={t("Payment methods")}>
        {METHODS.map((m) => (
          <span key={m} className="rounded-md border bg-card px-2 py-1 text-[11px] font-semibold text-foreground/80">{m}</span>
        ))}
      </div>
      <p className="flex gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-success" />
        {t("You'll pay on Moyasar's secure page, licensed by the Saudi Central Bank (SAMA). We never see your card details.")}
      </p>
    </div>
  );
}
