"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flag, FlagOff, MoreHorizontal, Package, Trash2 } from "lucide-react";
import type { AdminProductRow } from "@marketplace/shared";
import { thumbUrl } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { ReasonDialog } from "@/components/common/ReasonDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { assetUrl } from "@/config/env";
import { queryKeys } from "@/constants/query-keys";
import { SearchForm } from "@/features/admin/components/SearchForm";
import { adminApi } from "@/features/admin/services/adminApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const MODERATION = [
  { value: "", label: "All products" },
  { value: "true", label: "Flagged only" },
  { value: "false", label: "Not flagged" },
];

type Pending = { kind: "flag" | "remove"; product: AdminProductRow } | null;

function AdminProducts() {
  const qc = useQueryClient();
  const { t, sar } = useI18n();
  const [filters, setFilters] = useState({ page: 1, flagged: useSearchParams().get("flagged") ?? "", search: "" });
  const [pending, setPending] = useState<Pending>(null);
  const update = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.adminProducts(filters),
    queryFn: () => adminApi.products(filters),
    placeholderData: (prev) => prev,
  });

  const done = (message: string) => () => {
    toast.success(message);
    setPending(null);
    void qc.invalidateQueries({ queryKey: queryKeys.admin });
  };
  const onError = (err: unknown) => toast.error(errorMessage(err));
  const flag = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.flagProduct(id, reason),
    onSuccess: done(t("Product hidden from the shop")),
    onError,
  });
  const unflag = useMutation({ mutationFn: (id: string) => adminApi.unflagProduct(id), onSuccess: done(t("Flag cleared")), onError });
  const remove = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => adminApi.removeProduct(id, reason),
    onSuccess: (res) => done(res.mode === "hard" ? t("Product deleted") : t("Product had orders, so it was delisted and flagged"))(),
    onError,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("Products")} description={t("Flagging hides a listing from the shop and every cart until you clear it.")} />
      <div className="flex flex-wrap gap-3" data-tour="filters">
        <SearchForm placeholder={t("Search product or store…")} onSearch={(search) => update({ search })} />
        <Select className="w-44" value={filters.flagged} onChange={(flagged) => update({ flagged })} options={MODERATION.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Moderation")} />
      </div>
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</Card>}
      {data && data.data.length === 0 && <EmptyState icon={Package} title={t("No products match")} />}
      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="list">
          <Table>
            <THead>
              <TR>
                <TH>{t("Product")}</TH>
                <TH className="hidden md:table-cell">{t("Seller")}</TH>
                <TH className="text-end">{t("Price")}</TH>
                <TH className="hidden text-end sm:table-cell">{t("Stock")}</TH>
                <TH>{t("Status")}</TH>
                <TH className="w-12"><span className="sr-only">{t("Actions")}</span></TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((p) => {
                const cover = p.coverImage ? assetUrl(thumbUrl(p.coverImage)) : null;
                return (
                  <TR key={p.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted">
                          {cover && <Image src={cover} alt="" fill sizes="40px" className="object-cover" />}
                        </div>
                        <div className="min-w-0">
                          {p.active && !p.flagged ? (
                            <Link href={`/products/${p.slug}`} target="_blank" className="block max-w-[240px] truncate font-medium hover:underline">{p.name}</Link>
                          ) : (
                            <p className="max-w-[240px] truncate font-medium">{p.name}</p>
                          )}
                          <p className="text-xs text-muted-foreground">{t(p.category.name)}</p>
                          {p.flagged && p.flagReason && <p className="max-w-[240px] truncate text-xs text-danger">{t("Flag: {reason}", { reason: p.flagReason })}</p>}
                        </div>
                      </div>
                    </TD>
                    <TD className="hidden md:table-cell">
                      {p.supplier.storeName ?? p.supplier.name}
                      {p.supplier.suspended && <Badge tone="danger" className="ms-1.5">{t("Suspended")}</Badge>}
                    </TD>
                    <TD className="num text-end"><bdi>{sar(p.price)}</bdi></TD>
                    <TD className="num hidden text-end sm:table-cell">{p.stock}</TD>
                    <TD>
                      {p.flagged ? <Badge tone="danger">{t("Flagged")}</Badge> : p.active ? <Badge tone="success">{t("Live")}</Badge> : <Badge>{t("Delisted")}</Badge>}
                    </TD>
                    <TD>
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("Actions for {name}", { name: p.name })} />}>
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {p.flagged ? (
                            <DropdownMenuItem onClick={() => unflag.mutate(p.id)}><FlagOff /> {t("Clear flag")}</DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => setPending({ kind: "flag", product: p })}><Flag /> {t("Flag and hide")}</DropdownMenuItem>
                          )}
                          <DropdownMenuItem danger onClick={() => setPending({ kind: "remove", product: p })}><Trash2 /> {t("Remove")}</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />

      {pending?.kind === "flag" && (
        <ReasonDialog
          key={`flag-${pending.product.id}`}
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={t("Flag “{name}”?", { name: pending.product.name })}
          description={t("It disappears from the shop and from every cart. The seller sees the reason.")}
          minLength={3}
          confirmLabel={t("Flag and hide")}
          danger
          loading={flag.isPending}
          onConfirm={(reason) => flag.mutate({ id: pending.product.id, reason })}
        />
      )}
      {pending?.kind === "remove" && (
        <ReasonDialog
          key={`remove-${pending.product.id}`}
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={t("Remove “{name}”?", { name: pending.product.name })}
          description={t("Products with order history are delisted and flagged instead of deleted.")}
          label={t("Reason")}
          confirmLabel={t("Remove")}
          danger
          loading={remove.isPending}
          onConfirm={(reason) => remove.mutate({ id: pending.product.id, reason: reason || undefined })}
        />
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return <Suspense><AdminProducts /></Suspense>;
}
