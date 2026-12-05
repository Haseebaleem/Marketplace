"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FolderTree, Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { ReasonDialog } from "@/components/common/ReasonDialog";
import { FormField } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { descendantsOf, toCategoryTree, type CategoryTreeRow } from "@/features/admin/utils/categoryTree";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const indent = (depth: number) => `${"  ".repeat(depth)}${depth ? "└ " : ""}`;

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const { t, tp } = useI18n();
  const { data, isLoading } = useQuery({ queryKey: queryKeys.adminCategories, queryFn: async () => (await adminApi.categories()).categories });
  const tree = useMemo(() => toCategoryTree(data ?? []), [data]);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [renaming, setRenaming] = useState<CategoryTreeRow | null>(null);
  const [deleting, setDeleting] = useState<CategoryTreeRow | null>(null);

  const parentOptions = (exclude?: Set<string>) => [
    { value: "", label: t("Top level") },
    ...tree.filter((c) => !exclude?.has(c.id)).map((c) => ({ value: c.id, label: `${indent(c.depth)}${c.name}` })),
  ];

  const done = (message: string) => {
    toast.success(message);
    void qc.invalidateQueries({ queryKey: queryKeys.adminCategories });
    void qc.invalidateQueries({ queryKey: queryKeys.categories });
  };
  const onError = (err: unknown) => toast.error(errorMessage(err));
  const create = useMutation({
    mutationFn: () => adminApi.createCategory(name.trim(), parentId || null),
    onSuccess: () => { done(t("Category created")); setName(""); },
    onError,
  });
  const rename = useMutation({
    mutationFn: ({ id, value }: { id: string; value: string }) => adminApi.updateCategory(id, { name: value }),
    onSuccess: () => { done(t("Renamed")); setRenaming(null); },
    onError,
  });
  const move = useMutation({
    mutationFn: ({ id, parent }: { id: string; parent: string | null }) => adminApi.updateCategory(id, { parentId: parent }),
    onSuccess: () => done(t("Moved")),
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteCategory(id),
    onSuccess: () => { done(t("Deleted")); setDeleting(null); },
    onError,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("Categories")} description={t("The tree buyers browse by. Only empty categories can be deleted.")} />
      <Card data-tour="category-form">
        <CardHeader><CardTitle>{t("Add a category")}</CardTitle></CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length >= 2) create.mutate();
            }}
          >
            <FormField id="cat-name" label={t("Name")} className="flex-1">
              <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </FormField>
            <FormField id="cat-parent" label={t("Parent")} className="sm:w-60">
              <Select id="cat-parent" value={parentId} onChange={setParentId} options={parentOptions()} />
            </FormField>
            <Button type="submit" variant="brand" loading={create.isPending} disabled={name.trim().length < 2}>{t("Add")}</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden" data-tour="list">
        {isLoading && <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>}
        {data && tree.length === 0 && <div className="p-4"><EmptyState icon={FolderTree} title={t("No categories yet")} /></div>}
        <ul className="divide-y">
          {tree.map((c) => {
            const inUse = c.productCount > 0 || c.childCount > 0;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1" style={{ paddingInlineStart: c.depth * 20 }}>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">
                    <bdi className="num">/{c.slug}</bdi> · {tp(c.productCount, "{count} product", "{count} products")}
                    {c.childCount > 0 ? ` · ${tp(c.childCount, "{count} subcategory", "{count} subcategories")}` : ""}
                  </p>
                </div>
                <Select
                  className="w-48"
                  value={c.parentId ?? ""}
                  disabled={move.isPending}
                  onChange={(v) => move.mutate({ id: c.id, parent: v || null })}
                  options={parentOptions(descendantsOf(tree, c.id))}
                  aria-label={t("Parent of {name}", { name: c.name })}
                />
                <Button size="sm" variant="outline" onClick={() => setRenaming(c)}><Pencil /> {t("Rename")}</Button>
                {inUse ? (
                  <Tooltip content={t("Only empty categories can be deleted")}>
                    <span tabIndex={0}><Button size="sm" variant="ghost" disabled aria-label={t("Delete {name}", { name: c.name })}><Trash2 /></Button></span>
                  </Tooltip>
                ) : (
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => setDeleting(c)} aria-label={t("Delete {name}", { name: c.name })}><Trash2 /></Button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {renaming && (
        <ReasonDialog
          key={renaming.id}
          open
          onOpenChange={(o) => !o && setRenaming(null)}
          title={t("Rename “{name}”", { name: renaming.name })}
          label={t("New name")}
          initialValue={renaming.name}
          minLength={2}
          confirmLabel={t("Rename")}
          loading={rename.isPending}
          onConfirm={(value) => (value === renaming.name ? setRenaming(null) : rename.mutate({ id: renaming.id, value }))}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("Delete “{name}”?", { name: deleting?.name ?? "" })}
        description={t("This category is empty, so nothing else changes.")}
        confirmLabel={t("Delete")}
        danger
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
