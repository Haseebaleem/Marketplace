"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BadgeCheck, Users } from "lucide-react";
import type { AdminUserRow } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { ReasonDialog } from "@/components/common/ReasonDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { queryKeys } from "@/constants/query-keys";
import { SearchForm } from "@/features/admin/components/SearchForm";
import { adminApi } from "@/features/admin/services/adminApi";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const ROLES = [
  { value: "", label: "All roles" },
  { value: "BUYER", label: "Buyers" },
  { value: "SUPPLIER", label: "Sellers" },
  { value: "ADMIN", label: "Admins" },
];
const ROLE_LABEL = { BUYER: "Buyer", SUPPLIER: "Seller", ADMIN: "Admin" } as const;
const STATUSES = [
  { value: "", label: "Any status" },
  { value: "false", label: "Active" },
  { value: "true", label: "Suspended" },
];

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const { user: me } = useCurrentUser();
  const { t, date } = useI18n();
  const [filters, setFilters] = useState({ page: 1, role: "", suspended: "", search: "" });
  const [target, setTarget] = useState<AdminUserRow | null>(null);
  const update = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.adminUsers(filters),
    queryFn: () => adminApi.users(filters),
    placeholderData: (prev) => prev,
  });

  const suspension = useMutation({
    mutationFn: ({ id, next, reason }: { id: string; next: boolean; reason?: string }) => adminApi.setSuspension(id, next, reason),
    onSuccess: (_res, v) => {
      toast.success(v.next ? t("User suspended") : t("User reinstated"));
      setTarget(null);
      void qc.invalidateQueries({ queryKey: queryKeys.admin });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("Users")} description={t("Buyers, sellers and admins. Suspended users are signed out and blocked.")} />
      <div className="flex flex-wrap gap-3" data-tour="filters">
        <SearchForm placeholder={t("Search name, email or store…")} onSearch={(search) => update({ search })} />
        <Select className="w-40" value={filters.role} onChange={(role) => update({ role })} options={ROLES.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Role")} />
        <Select className="w-40" value={filters.suspended} onChange={(suspended) => update({ suspended })} options={STATUSES.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Status")} />
      </div>
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</Card>}
      {data && data.data.length === 0 && <EmptyState icon={Users} title={t("No users match")} description={t("Try a different search or filter.")} />}
      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="list">
          <Table>
            <THead>
              <TR>
                <TH>{t("User")}</TH>
                <TH>{t("Role")}</TH>
                <TH className="hidden text-end md:table-cell">{t("Products")}</TH>
                <TH className="hidden text-end md:table-cell">{t("Orders")}</TH>
                <TH className="hidden lg:table-cell">{t("Joined")}</TH>
                <TH><span className="sr-only">{t("Actions")}</span></TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((u) => (
                <TR key={u.id}>
                  <TD>
                    <div className="font-medium">{u.name}</div>
                    <div className="text-xs text-muted-foreground"><bdi>{u.email}</bdi></div>
                    {u.storeName && <div className="text-xs text-muted-foreground">{t("Store: {name}", { name: u.storeName })}</div>}
                  </TD>
                  <TD>
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={u.role === "ADMIN" ? "brand" : u.role === "SUPPLIER" ? "primary" : "neutral"}>{t(ROLE_LABEL[u.role])}</Badge>
                      {u.identityVerified && <Badge tone="success"><BadgeCheck className="size-3" /> {t("Nafath")}</Badge>}
                      {u.role === "SUPPLIER" && !u.identityVerified && <Badge tone="warning">{t("Unverified")}</Badge>}
                      {u.suspended && <Badge tone="danger">{t("Suspended")}</Badge>}
                    </div>
                  </TD>
                  <TD className="num hidden text-end md:table-cell">{u.productCount}</TD>
                  <TD className="num hidden text-end md:table-cell">{u.orderCount}</TD>
                  <TD className="hidden text-muted-foreground lg:table-cell">{date(u.createdAt)}</TD>
                  <TD className="text-end">
                    {u.role !== "ADMIN" && u.id !== me?.id && (
                      u.suspended ? (
                        <Button size="sm" variant="outline" disabled={suspension.isPending} onClick={() => suspension.mutate({ id: u.id, next: false })}>{t("Reinstate")}</Button>
                      ) : (
                        <Button size="sm" variant="danger" disabled={suspension.isPending} onClick={() => setTarget(u)}>{t("Suspend")}</Button>
                      )
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />

      {target && (
        <ReasonDialog
          key={target.id}
          open
          onOpenChange={(o) => !o && setTarget(null)}
          title={t("Suspend {email}?", { email: target.email })}
          description={target.role === "SUPPLIER" ? t("They will be signed out and their products hidden from the shop. The reason is emailed to them.") : t("They will be signed out and unable to shop. The reason is emailed to them.")}
          label={t("Reason")}
          confirmLabel={t("Suspend")}
          danger
          loading={suspension.isPending}
          onConfirm={(reason) => suspension.mutate({ id: target.id, next: true, reason: reason || undefined })}
        />
      )}
    </div>
  );
}
