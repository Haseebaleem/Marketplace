"use client";

import { use } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, FileCode2, Printer } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { InvoiceDocument } from "@/features/invoices/components/InvoiceDocument";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

export default function AdminInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const { data: invoice, isLoading, error } = useQuery({ queryKey: queryKeys.adminInvoice(id), queryFn: async () => (await adminApi.invoice(id)).invoice });
  const xml = useMutation({
    mutationFn: () => adminApi.downloadInvoiceXml(id, invoice!.number),
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/invoices" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("E-invoices (ZATCA)")}
        </Link>
        {invoice && (
          <div className="flex gap-2" data-tour="admin-invoice-actions">
            <ButtonLink href={`/admin/orders/${invoice.orderId}`} size="sm" variant="ghost">{t("Open order")}</ButtonLink>
            <Button size="sm" variant="outline" loading={xml.isPending} onClick={() => xml.mutate()}><FileCode2 /> {t("Download XML")}</Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> {t("Print or save as PDF")}</Button>
          </div>
        )}
      </div>
      {isLoading ? (
        <Skeleton className="h-[600px] w-full rounded-2xl" />
      ) : error || !invoice ? (
        <EmptyState title={t("Invoice not found")} description={errorMessage(error)} action={<ButtonLink href="/admin/invoices" size="sm" variant="outline">{t("Back")}</ButtonLink>} />
      ) : (
        <InvoiceDocument invoice={invoice} />
      )}
    </div>
  );
}
