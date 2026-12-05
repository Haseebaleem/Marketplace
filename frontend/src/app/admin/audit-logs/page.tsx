"use client";

import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ScrollText } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { FormField } from "@/components/forms/FormField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { cn } from "@/utils/cn";
import { useI18n } from "@/i18n/I18nProvider";

const ENTITY_TYPES = ["User", "SupplierProfile", "BuyerProfile", "Product", "Order", "Category", "Review", "Payout"];
const ROLE_LABEL = { BUYER: "Buyer", SUPPLIER: "Seller", ADMIN: "Admin" } as const;
const EMPTY = { page: 1, action: "", entityType: "", from: "", to: "" };

export default function AuditLogPage() {
  const [filters, setFilters] = useState(EMPTY);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { t, dateTime } = useI18n();
  const update = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.adminAudit(filters),
    queryFn: () =>
      adminApi.auditLogs({
        page: filters.page,
        action: filters.action,
        entityType: filters.entityType,
        // Whole days in the admin's own time zone.
        from: filters.from ? new Date(`${filters.from}T00:00:00`).toISOString() : undefined,
        to: filters.to ? new Date(`${filters.to}T23:59:59.999`).toISOString() : undefined,
      }),
    placeholderData: (prev) => prev,
  });

  const actionOptions = [{ value: "", label: t("All actions") }, ...(data?.actions ?? []).map((a) => ({ value: a, label: a }))];
  const entityOptions = [{ value: "", label: t("All entities") }, ...ENTITY_TYPES.map((e) => ({ value: e, label: e }))];
  const filtered = filters.action || filters.entityType || filters.from || filters.to;

  return (
    <div className="space-y-6">
      <PageHeader title={t("Audit log")} description={t("Every sensitive action: who did it, to what, and from which IP.")} />
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5" data-tour="filters">
        <FormField id="a-action" label={t("Action")}>
          <Select id="a-action" value={filters.action} onChange={(action) => update({ action })} options={actionOptions} />
        </FormField>
        <FormField id="a-entity" label={t("Entity")}>
          <Select id="a-entity" value={filters.entityType} onChange={(entityType) => update({ entityType })} options={entityOptions} />
        </FormField>
        <FormField id="a-from" label={t("From")}>
          <Input id="a-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => update({ from: e.target.value })} />
        </FormField>
        <FormField id="a-to" label={t("To")}>
          <Input id="a-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => update({ to: e.target.value })} />
        </FormField>
        <div className="flex items-end">
          <Button variant="ghost" className="w-full" disabled={!filtered} onClick={() => setFilters(EMPTY)}>{t("Clear filters")}</Button>
        </div>
      </Card>
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</Card>}
      {data && data.data.length === 0 && <EmptyState icon={ScrollText} title={t("No entries match")} description={filtered ? t("Try widening the filters.") : undefined} />}
      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="list">
          <Table>
            <THead>
              <TR>
                <TH className="w-8"><span className="sr-only">{t("Details")}</span></TH>
                <TH>{t("When")}</TH>
                <TH>{t("Action")}</TH>
                <TH>{t("Actor")}</TH>
                <TH className="hidden md:table-cell">{t("Entity")}</TH>
                <TH className="hidden lg:table-cell">IP</TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((log) => {
                const open = expanded === log.id;
                return (
                  <Fragment key={log.id}>
                    <TR className="cursor-pointer" onClick={() => setExpanded(open ? null : log.id)}>
                      <TD>
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-label={open ? t("Hide details") : t("Show details")}
                          className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-accent"
                          onClick={(e) => { e.stopPropagation(); setExpanded(open ? null : log.id); }}
                        >
                          <ChevronRight className={cn("size-4 transition-transform", open ? "rotate-90" : "rtl:rotate-180")} />
                        </button>
                      </TD>
                      <TD className="num whitespace-nowrap text-muted-foreground">{dateTime(log.createdAt)}</TD>
                      <TD><Badge tone="primary" className="font-mono">{log.action}</Badge></TD>
                      <TD>
                        {log.user ? (
                          <>
                            <div>{log.user.name}</div>
                            <div className="text-xs text-muted-foreground"><bdi>{log.user.email}</bdi> · {t(ROLE_LABEL[log.user.role])}</div>
                          </>
                        ) : (
                          <span className="text-muted-foreground">{t("System")}</span>
                        )}
                      </TD>
                      <TD className="hidden md:table-cell">
                        <div>{log.entityType}</div>
                        {log.entityId && <div className="num text-xs text-muted-foreground">{log.entityId.slice(0, 8)}…</div>}
                      </TD>
                      <TD className="num hidden text-xs text-muted-foreground lg:table-cell" dir="ltr">{log.ipAddress ?? "–"}</TD>
                    </TR>
                    {open && (
                      <tr className="border-b bg-muted/40">
                        <td colSpan={6} className="px-4 py-3">
                          <pre dir="ltr" className="num overflow-x-auto whitespace-pre-wrap text-xs">
                            {JSON.stringify({ entityId: log.entityId, metadata: log.metadata }, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
    </div>
  );
}
