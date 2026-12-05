"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { FormField } from "@/components/forms/FormField";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { useI18n } from "@/i18n/I18nProvider";

export default function AdminInvoicesPage() {
  const { t, sar, dateTime } = useI18n();
  const [filters, setFilters] = useState({ page: 1, type: "", search: "" });
  const update = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const { data, isLoading, error } = useQuery({
    queryKey: queryKeys.adminInvoices(filters),
    queryFn: () => adminApi.invoices({ page: filters.page, type: filters.type || undefined, search: filters.search.trim() || undefined }),
    placeholderData: (p) => p,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("E-invoices (ZATCA)")}
        description={t("Every simplified tax invoice and credit note, numbered in one chain. Each is issued automatically when an order is paid or a store's part is cancelled or refunded.")}
      />
      <div className="rounded-2xl border border-info/30 bg-info/8 p-4 text-sm" data-tour="admin-invoices-phase">
        <p className="font-medium">{t("ZATCA phase 1 (generation) is live.")}</p>
        <p className="text-muted-foreground">{t("Invoices carry the QR code, UUID, counter and hash chain. Phase 2 (signing and reporting to Fatoora) needs the marketplace's own CSID from ZATCA onboarding.")}</p>
      </div>
      <Card className="grid gap-3 p-4 sm:grid-cols-[1fr_220px]" data-tour="admin-invoices-filters">
        <FormField id="i-search" label={t("Search")}>
          <Input id="i-search" value={filters.search} onChange={(e) => update({ search: e.target.value })} placeholder={t("Invoice number, order number or buyer")} />
        </FormField>
        <FormField id="i-type" label={t("Type")}>
          <Select id="i-type" value={filters.type} onChange={(type) => update({ type })} options={[
            { value: "", label: t("All documents") },
            { value: "INVOICE", label: t("Tax invoices") },
            { value: "CREDIT_NOTE", label: t("Credit notes") },
          ]} />
        </FormField>
      </Card>
      <ErrorAlert error={error} />
      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</Card>}
      {data && data.data.length === 0 && <EmptyState icon={ReceiptText} title={t("No invoices yet")} description={t("They're issued when orders are paid.")} />}
      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="admin-invoices-table">
          <Table>
            <THead>
              <TR>
                <TH>{t("Document")}</TH>
                <TH>{t("Type")}</TH>
                <TH className="hidden md:table-cell">{t("Order")}</TH>
                <TH className="hidden lg:table-cell">{t("Buyer")}</TH>
                <TH className="hidden text-end sm:table-cell">{t("VAT")}</TH>
                <TH className="text-end">{t("Total")}</TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((inv) => (
                <TR key={inv.id}>
                  <TD>
                    <Link href={`/admin/invoices/${inv.id}`} className="num font-medium whitespace-nowrap hover:underline">{inv.number}</Link>
                    <div className="num text-xs text-muted-foreground">{dateTime(inv.issuedAt)}</div>
                  </TD>
                  <TD><Badge tone={inv.type === "INVOICE" ? "primary" : "warning"}>{inv.type === "INVOICE" ? t("Tax invoice") : t("Credit note")}</Badge></TD>
                  <TD className="hidden md:table-cell"><Link href={`/admin/orders/${inv.orderId}`} className="num whitespace-nowrap hover:underline">{inv.orderNumber}</Link></TD>
                  <TD className="hidden lg:table-cell">{inv.buyerName}</TD>
                  <TD className="num hidden text-end text-muted-foreground sm:table-cell"><bdi>{sar(inv.vatAmount)}</bdi></TD>
                  <TD className="num text-end font-semibold"><bdi>{inv.type === "CREDIT_NOTE" ? "−" : ""}{sar(inv.totalInclVat)}</bdi></TD>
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
