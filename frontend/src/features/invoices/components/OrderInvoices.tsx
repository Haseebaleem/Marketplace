"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FileText, ReceiptText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { queryKeys } from "@/constants/query-keys";
import { buyerApi } from "@/features/orders/services/buyerApi";
import { useI18n } from "@/i18n/I18nProvider";

/** The order's ZATCA documents: its tax invoice and any credit notes. */
export function OrderInvoices({ orderId, paid }: { orderId: string; paid: boolean }) {
  const { t, sar, date } = useI18n();
  const { data } = useQuery({
    queryKey: queryKeys.orderInvoices(orderId),
    queryFn: async () => (await buyerApi.invoices(orderId)).invoices,
    enabled: paid,
  });
  if (!paid || !data?.length) return null;
  return (
    <Card data-tour="order-invoices">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ReceiptText className="size-4 text-primary" /> {t("Tax invoices")}</CardTitle>
        <CardDescription>{t("ZATCA e-invoices with a QR code you can scan.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {data.map((inv) => (
          <Link
            key={inv.id}
            href={`/orders/${orderId}/invoices/${inv.id}`}
            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-accent"
          >
            <span className="flex min-w-0 items-center gap-2">
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="block font-medium">{inv.type === "INVOICE" ? t("Tax invoice") : t("Credit note")}</span>
                <span className="num block text-xs text-muted-foreground">{inv.number} · {date(inv.issuedAt)}</span>
              </span>
            </span>
            <span className="num shrink-0 text-xs"><bdi>{inv.type === "CREDIT_NOTE" ? "−" : ""}{sar(inv.totalInclVat)}</bdi></span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
