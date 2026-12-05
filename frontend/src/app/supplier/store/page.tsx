"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, ImagePlus, Landmark } from "lucide-react";
import { z } from "zod";
import { isValidSaudiIban, normalizeIban, storeNameSchema } from "@marketplace/shared";
import { PageHeader } from "@/components/common/PageHeader";
import { TextField } from "@/components/forms/TextField";
import { TextareaField } from "@/components/forms/TextareaField";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { assetUrl } from "@/config/env";
import { shrinkImage } from "@/utils/shrinkImage";
import { queryKeys } from "@/constants/query-keys";
import { supplierApi } from "@/features/supplier/services/supplierApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const schema = z.object({
  storeName: storeNameSchema,
  description: z.string().trim().max(2000, "Description must be at most 2000 characters"),
  iban: z
    .string()
    .transform(normalizeIban)
    .refine((v) => v === "" || isValidSaudiIban(v), "Enter a valid Saudi IBAN (SA followed by 22 digits)"),
  bankName: z.string().trim().max(100),
  accountHolder: z.string().trim().max(120),
});
type Values = z.output<typeof schema>;

export default function StoreProfilePage() {
  const qc = useQueryClient();
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const preview = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const { data: profile, isLoading } = useQuery({ queryKey: queryKeys.supplierProfile, queryFn: async () => (await supplierApi.profile()).profile });
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { storeName: "", description: "", iban: "", bankName: "", accountHolder: "" } });
  const { errors } = form.formState;

  useEffect(() => {
    if (profile) form.reset({
      storeName: profile.storeName,
      description: profile.description ?? "",
      iban: profile.iban ?? "",
      bankName: profile.bankName ?? "",
      accountHolder: profile.accountHolder ?? "",
    });
  }, [profile, form]);

  const save = useMutation({
    mutationFn: (v: Values) => supplierApi.updateProfile(v, logo),
    onSuccess: (res) => {
      toast.success(res.changed.length ? t("Store profile saved") : t("No changes to save"));
      setLogo(null);
      qc.setQueryData(queryKeys.supplierProfile, res.profile);
      void qc.invalidateQueries({ queryKey: ["auth", "me"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  const currentLogo = preview ?? assetUrl(profile?.logoUrl);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={t("Store profile")}
        description={t("How buyers see your storefront.")}
        actions={profile && <ButtonLink href={`/stores/${profile.storeSlug}`} target="_blank" variant="outline" size="sm"><ExternalLink /> {t("View store")}</ButtonLink>}
      />
      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-6">
        <Card data-tour="store-profile">
          <CardHeader>
            <CardTitle>{t("Public profile")}</CardTitle>
            <CardDescription>
              {t("Store URL:")} <bdi className="num text-foreground">/stores/{profile?.storeSlug}</bdi> {t("(set automatically)")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-muted text-muted-foreground">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview or uploaded logo */}
                {currentLogo ? <img src={currentLogo} alt={t("Store logo")} className="size-full object-cover" /> : <ImagePlus className="size-6" />}
              </div>
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                    {logo ? t("Choose another") : t("Upload logo")}
                  </Button>
                  {logo && <Button type="button" variant="ghost" size="sm" onClick={() => setLogo(null)}>{t("Undo")}</Button>}
                </div>
                <p className="text-xs text-muted-foreground">{t("JPG, PNG or WebP up to 5 MB. Saved with the form.")}</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    // Logos are shown small: 800px is plenty and keeps the upload light.
                    if (file) void shrinkImage(file, 800).then(setLogo);
                  }}
                />
              </div>
            </div>
            <TextField name="storeName" label={t("Store name")} register={form.register} error={errors.storeName?.message} />
            <TextareaField name="description" label={t("Description")} rows={4} optional register={form.register} error={errors.description?.message} />
          </CardContent>
        </Card>
        <Card data-tour="store-bank">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Landmark className="size-4 text-primary" /> {t("Payout bank account")}</CardTitle>
            <CardDescription>{t("Where the marketplace sends your earnings. Only admins see it, to make the transfer.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <TextField name="iban" label={t("IBAN")} register={form.register} error={errors.iban?.message} placeholder="SA03 8000 0000 6080 1016 7519" dir="ltr" autoComplete="off" hint={t("Saudi IBAN: SA followed by 22 digits, from your bank app.")} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="bankName" label={t("Bank")} optional register={form.register} error={errors.bankName?.message} placeholder={t("e.g. {example}", { example: t("Al Rajhi Bank") })} />
              <TextField name="accountHolder" label={t("Account holder")} optional register={form.register} error={errors.accountHolder?.message} />
            </div>
          </CardContent>
        </Card>
        <div className="flex justify-end" data-tour="store-save">
          <Button type="submit" loading={save.isPending} disabled={!form.formState.isDirty && !logo}>{t("Save changes")}</Button>
        </div>
      </form>
    </div>
  );
}
