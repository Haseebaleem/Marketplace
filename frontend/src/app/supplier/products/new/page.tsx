"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { productCreateBodySchema } from "@marketplace/shared";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { queryKeys } from "@/constants/query-keys";
import { ImageUploader } from "@/features/supplier/components/ImageUploader";
import { ProductFields } from "@/features/supplier/components/ProductFields";
import { supplierApi, type ProductFields as Fields } from "@/features/supplier/services/supplierApi";
import { ApiError, errorMessage } from "@/services/api-client";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { IdentityCard } from "@/features/identity/components/IdentityCard";
import { useI18n } from "@/i18n/I18nProvider";

export default function NewProductPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [images, setImages] = useState<File[]>([]);
  const { t } = useI18n();
  const { user } = useCurrentUser();
  const form = useForm({
    resolver: zodResolver(productCreateBodySchema),
    defaultValues: { name: "", description: "", categoryId: "", price: "", stock: "" },
  });

  const create = useMutation({
    mutationFn: (fields: Fields) => supplierApi.createProduct(fields, images),
    onSuccess: ({ product }) => {
      toast.success(t("“{name}” is live", { name: product.name }));
      void qc.invalidateQueries({ queryKey: queryKeys.supplier });
      router.push("/supplier/products");
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === "IDENTITY_VERIFICATION_REQUIRED") void qc.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.error(errorMessage(err));
    },
  });

  const onSubmit = form.handleSubmit((v) => {
    if (images.length === 0) {
      toast.error(t("Add at least one image"));
      return;
    }
    create.mutate(v);
  });

  if (user && !user.identityVerified) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title={t("New product")} description={t("Verify your identity with Nafath before listing your first product.")} />
        <IdentityCard required />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("New product")} description={t("Listed for buyers as soon as you save.")} />
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Card>
          <CardHeader><CardTitle>{t("Details")}</CardTitle></CardHeader>
          <CardContent>
            <ProductFields register={form.register} control={form.control} errors={form.formState.errors} />
          </CardContent>
        </Card>
        <Card data-tour="images">
          <CardHeader>
            <CardTitle>{t("Images")}</CardTitle>
            <CardDescription>{t("The first image is the cover. At least one is required.")}</CardDescription>
          </CardHeader>
          <CardContent><ImageUploader files={images} onChange={setImages} /></CardContent>
        </Card>
        <div className="flex justify-end gap-2" data-tour="submit">
          <ButtonLink href="/supplier/products" variant="ghost">{t("Cancel")}</ButtonLink>
          <Button type="submit" variant="brand" loading={create.isPending}>{t("Create product")}</Button>
        </div>
      </form>
    </div>
  );
}
