"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink, Trash2 } from "lucide-react";
import { MAX_PRODUCT_IMAGES, productCreateBodySchema, thumbUrl } from "@marketplace/shared";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { assetUrl } from "@/config/env";
import { queryKeys } from "@/constants/query-keys";
import { ImageUploader } from "@/features/supplier/components/ImageUploader";
import { ProductFields } from "@/features/supplier/components/ProductFields";
import { supplierApi, type ProductFields as Fields } from "@/features/supplier/services/supplierApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { t, tp } = useI18n();
  const key = queryKeys.supplierProduct(id);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [imageToRemove, setImageToRemove] = useState<string | null>(null);

  const { data: product, isLoading, error } = useQuery({ queryKey: key, queryFn: async () => (await supplierApi.product(id)).product });
  const form = useForm({
    resolver: zodResolver(productCreateBodySchema),
    defaultValues: { name: "", description: "", categoryId: "", price: "", stock: "" },
  });

  useEffect(() => {
    if (!product) return;
    form.reset({ name: product.name, description: product.description, categoryId: product.categoryId, price: product.price, stock: String(product.stock) });
  }, [product, form]);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: queryKeys.supplier });
  };
  const onError = (err: unknown) => toast.error(errorMessage(err));

  const save = useMutation({
    mutationFn: (fields: Fields) => supplierApi.updateProduct(id, fields),
    onSuccess: (res) => {
      toast.success(res.changed.length ? t("Product saved") : t("No changes to save"));
      refresh();
    },
    onError,
  });
  const setActive = useMutation({
    mutationFn: (active: boolean) => supplierApi.updateProduct(id, { active }),
    onSuccess: (res) => {
      toast.success(res.product.active ? t("Listed for buyers") : t("Delisted"));
      refresh();
    },
    onError,
  });
  const addImages = useMutation({
    mutationFn: () => supplierApi.addImages(id, newImages),
    onSuccess: () => {
      toast.success(t("Images added"));
      setNewImages([]);
      refresh();
    },
    onError,
  });
  const removeImage = useMutation({
    mutationFn: (imageId: string) => supplierApi.removeImage(id, imageId),
    onSuccess: () => {
      setImageToRemove(null);
      refresh();
    },
    onError,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }
  if (error || !product) {
    return <EmptyState title={t("Product not found")} description={errorMessage(error)} action={<ButtonLink href="/supplier/products" size="sm" variant="outline">{t("Back to products")}</ButtonLink>} />;
  }

  const imageCount = product.images.length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/supplier/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("Products")}
      </Link>
      <PageHeader
        title={t("Edit product")}
        description={product.name}
        actions={
          product.active && !product.flagged && (
            <ButtonLink href={`/products/${product.slug}`} target="_blank" variant="outline" size="sm"><ExternalLink /> {t("View in shop")}</ButtonLink>
          )
        }
      />

      {product.flagged && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/8 px-4 py-3 text-sm text-danger">
          {product.flagReason ? t("An admin hid this product from the shop: {reason}", { reason: product.flagReason }) : t("An admin hid this product from the shop.")}
        </div>
      )}

      <Card data-tour="listed">
        <CardContent className="flex items-center justify-between gap-4 pt-5">
          <div>
            <p className="text-sm font-medium">{t("Listed for buyers")}</p>
            <p className="text-xs text-muted-foreground">{t("Delisted products stay in your catalogue but can't be bought.")}</p>
          </div>
          <Switch checked={product.active} disabled={setActive.isPending} onCheckedChange={(v) => setActive.mutate(v)} aria-label={t("Listed for buyers")} />
        </CardContent>
      </Card>

      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-4">
        <Card>
          <CardHeader><CardTitle>{t("Details")}</CardTitle></CardHeader>
          <CardContent>
            <ProductFields register={form.register} control={form.control} errors={form.formState.errors} />
          </CardContent>
        </Card>
        <div className="flex justify-end">
          <Button type="submit" data-tour="save" loading={save.isPending} disabled={!form.formState.isDirty}>{t("Save changes")}</Button>
        </div>
      </form>

      <Card data-tour="images">
        <CardHeader>
          <CardTitle>{t("Images")}</CardTitle>
          <CardDescription>
            {t("{used} of {max} used.", { used: imageCount, max: MAX_PRODUCT_IMAGES })} {t("A product always keeps at least one image.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {product.images.map((img, i) => (
              <div key={img.id} className="group relative aspect-square overflow-hidden rounded-lg border bg-muted">
                <Image src={assetUrl(thumbUrl(img.url)) ?? ""} alt={t("Image {n}", { n: i + 1 })} fill sizes="140px" className="object-cover" />
                {i === 0 && <span className="absolute bottom-1 start-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">{t("Cover")}</span>}
                {imageCount > 1 && (
                  <button
                    type="button"
                    onClick={() => setImageToRemove(img.id)}
                    className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-background/90 text-danger opacity-0 shadow-elev transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    aria-label={t("Remove image {n}", { n: i + 1 })}
                  >
                    <Trash2 className="size-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {imageCount < MAX_PRODUCT_IMAGES && (
            <div className="space-y-3 border-t pt-4">
              <ImageUploader files={newImages} onChange={setNewImages} existingCount={imageCount} />
              <Button type="button" variant="outline" disabled={newImages.length === 0} loading={addImages.isPending} onClick={() => addImages.mutate()}>
                {newImages.length ? tp(newImages.length, "Upload {count} image", "Upload {count} images") : t("Upload images")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={imageToRemove !== null}
        onOpenChange={(o) => !o && setImageToRemove(null)}
        title={t("Remove this image?")}
        confirmLabel={t("Remove")}
        danger
        loading={removeImage.isPending}
        onConfirm={() => imageToRemove && removeImage.mutate(imageToRemove)}
      />
    </div>
  );
}
