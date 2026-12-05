"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { addressSchema } from "@marketplace/shared";
import { PageHeader } from "@/components/common/PageHeader";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { ChangePasswordCard } from "@/features/auth/components/ChangePasswordCard";
import { AddressFields, EMPTY_ADDRESS } from "@/features/orders/components/AddressFields";
import { useBuyerProfile } from "@/features/orders/hooks/useBuyerOrders";
import { buyerApi } from "@/features/orders/services/buyerApi";
import { errorMessage } from "@/services/api-client";
import { IdentityCard } from "@/features/identity/components/IdentityCard";
import { CurrencySwitcher, LanguageSwitcher } from "@/components/layout/LocaleSwitchers";
import { useI18n } from "@/i18n/I18nProvider";

const formSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  phone: z.string().trim().max(30),
  shippingAddress: addressSchema,
});
type FormOutput = z.output<typeof formSchema>;

export default function AccountPage() {
  const qc = useQueryClient();
  const { t } = useI18n();
  const { data: profile, isLoading } = useBuyerProfile();
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", phone: "", shippingAddress: { ...EMPTY_ADDRESS, country: "Saudi Arabia" } },
  });
  const { errors } = form.formState;

  useEffect(() => {
    if (!profile) return;
    form.reset({
      name: profile.name,
      phone: profile.phone ?? "",
      shippingAddress: { ...EMPTY_ADDRESS, fullName: profile.name, phone: profile.phone ?? "", ...(profile.defaultAddress ?? {}) },
    });
  }, [profile, form]);

  const save = useMutation({
    mutationFn: (v: FormOutput) => buyerApi.updateProfile({ name: v.name, phone: v.phone, defaultAddress: v.shippingAddress }),
    onSuccess: (res) => {
      qc.setQueryData(queryKeys.buyerProfile, res.profile);
      void qc.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success(t("Account saved"));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <PageHeader title={t("Account")} description={profile?.email} />
      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-6">
        <Card>
          <CardHeader><CardTitle>{t("Profile")}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <TextField name="name" label={t("Name")} autoComplete="name" register={form.register} error={errors.name?.message} />
            <TextField name="phone" label={t("Phone")} autoComplete="tel" optional register={form.register} error={errors.phone?.message} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("Default shipping address")}</CardTitle>
            <CardDescription>{t("Pre-filled at checkout.")}</CardDescription>
          </CardHeader>
          <CardContent><AddressFields register={form.register} errors={errors} /></CardContent>
        </Card>
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending} disabled={!form.formState.isDirty}>{t("Save changes")}</Button>
        </div>
      </form>
      <div className="mt-8 space-y-6">
        <IdentityCard />
        <Card>
          <CardHeader>
            <CardTitle>{t("Language and currency")}</CardTitle>
            <CardDescription>{t("Used across the site and in the emails we send you. Payments are always charged in Saudi riyals.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <LanguageSwitcher />
            <CurrencySwitcher />
          </CardContent>
        </Card>
        <ChangePasswordCard />
      </div>
    </div>
  );
}
