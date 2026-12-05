"use client";

import { use } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { InvoiceDocument } from "@/features/invoices/components/InvoiceDocument";
import { buyerApi } from "@/features/orders/services/buyerApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

export default function BuyerInvoicePage({ params }: { params: Promise<{ id: string; invoiceId: string }> }) {
  const { id, invoiceId } = use(params);
  const { t } = useI18n();
  const { data: invoice, isLoading, error } = useQuery({
    queryKey: queryKeys.orderInvoice(id, invoiceId),
    queryFn: async () => (await buyerApi.invoice(id, invoiceId)).invoice,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/orders/${id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("Back to order")}
        </Link>
        {invoice && <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> {t("Print or save as PDF")}</Button>}
      </div>
      {isLoading ? (
        <Skeleton className="h-[600px] w-full rounded-2xl" />
      ) : error || !invoice ? (
        <EmptyState title={t("Invoice not found")} description={errorMessage(error)} action={<ButtonLink href={`/orders/${id}`} size="sm" variant="outline">{t("Back to order")}</ButtonLink>} />
      ) : (
        <InvoiceDocument invoice={invoice} />
      )}
    </div>
  );
}
