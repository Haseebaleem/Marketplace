"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, EyeOff, MoreHorizontal, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { thumbUrl } from "@marketplace/shared";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { assetUrl } from "@/config/env";
import { queryKeys } from "@/constants/query-keys";
import { supplierApi, type SupplierProduct } from "@/features/supplier/services/supplierApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

export default function SupplierProductsPage() {
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<SupplierProduct | null>(null);
  const qc = useQueryClient();
  const { t, sar } = useI18n();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.supplierProducts(page),
    queryFn: () => supplierApi.products(page),
    placeholderData: (prev) => prev,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: queryKeys.supplier });
  };
  const remove = useMutation({
    mutationFn: (id: string) => supplierApi.deleteProduct(id),
    onSuccess: (res) => {
      toast.success(res.mode === "hard" ? t("Product deleted") : t("Product has orders, so it was delisted instead"));
      setToDelete(null);
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const toggle = useMutation({
    mutationFn: (p: SupplierProduct) => supplierApi.updateProduct(p.id, { active: !p.active }),
    onSuccess: (res) => {
      toast.success(res.product.active ? t("Listed for buyers") : t("Delisted"));
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Products")}
        description={t("Manage your listings, stock and prices.")}
        actions={<ButtonLink href="/supplier/products/new" variant="brand"><Plus /> {t("New product")}</ButtonLink>}
      />
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />

      {isLoading && <Card className="space-y-3 p-4">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</Card>}

      {data && data.data.length === 0 && (
        <EmptyState icon={Package} title={t("No products yet")} description={t("Add your first product to start selling.")} action={<ButtonLink href="/supplier/products/new" size="sm"><Plus /> {t("New product")}</ButtonLink>} />
      )}

      {data && data.data.length > 0 && (
        <Card className="overflow-hidden" data-tour="list">
          <Table>
            <THead>
              <TR>
                <TH>{t("Product")}</TH>
                <TH className="hidden md:table-cell">{t("Category")}</TH>
                <TH className="text-end">{t("Price")}</TH>
                <TH className="text-end">{t("Stock")}</TH>
                <TH>{t("Status")}</TH>
                <TH className="w-12"><span className="sr-only">{t("Actions")}</span></TH>
              </TR>
            </THead>
            <TBody>
              {data.data.map((p) => {
                const cover = p.images[0] ? assetUrl(thumbUrl(p.images[0].url)) : null;
                return (
                  <TR key={p.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted">
                          {cover && <Image src={cover} alt="" fill sizes="40px" className="object-cover" />}
                        </div>
                        <div className="min-w-0">
                          <Link href={`/supplier/products/${p.id}/edit`} className="block max-w-[260px] truncate font-medium hover:underline">{p.name}</Link>
                          {p.flagged && p.flagReason && <p className="max-w-[260px] truncate text-xs text-danger">{t("Hidden by admin: {reason}", { reason: p.flagReason })}</p>}
                        </div>
                      </div>
                    </TD>
                    <TD className="hidden text-muted-foreground md:table-cell">{t(p.category.name)}</TD>
                    <TD className="num text-end"><bdi>{sar(p.price)}</bdi></TD>
                    <TD className={`num text-end ${p.stock === 0 ? "text-danger" : ""}`}>{p.stock}</TD>
                    <TD>
                      {p.flagged ? <Badge tone="danger">{t("Hidden")}</Badge> : p.active ? <Badge tone="success">{t("Listed")}</Badge> : <Badge>{t("Delisted")}</Badge>}
                    </TD>
                    <TD>
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("Actions for {name}", { name: p.name })} />}>
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem href={`/supplier/products/${p.id}/edit`}><Pencil /> {t("Edit")}</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggle.mutate(p)}>
                            {p.active ? <><EyeOff /> {t("Delist")}</> : <><Eye /> {t("Relist")}</>}
                          </DropdownMenuItem>
                          <DropdownMenuItem danger onClick={() => setToDelete(p)}><Trash2 /> {t("Delete")}</DropdownMenuItem>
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
      <Pagination pagination={data?.pagination} onPage={setPage} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={t("Delete “{name}”?", { name: toDelete?.name ?? "" })}
        description={t("Products that already have orders are delisted instead, so order history stays intact.")}
        confirmLabel={t("Delete")}
        danger
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  );
}
