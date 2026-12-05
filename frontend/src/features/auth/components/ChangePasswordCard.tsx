"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { changePasswordSchema, type ChangePasswordInput } from "@marketplace/shared";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, errorMessage } from "@/services/api-client";
import { useT } from "@/i18n/I18nProvider";
import { authApi } from "../services/authApi";
import { useAuthStore } from "../store/authStore";

/** Change password; other sessions are signed out, this one gets a fresh token. */
export function ChangePasswordCard() {
  const setSession = useAuthStore((s) => s.setSession);
  const t = useT();
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const { errors } = form.formState;

  const change = useMutation({
    mutationFn: (v: ChangePasswordInput) => authApi.changePassword(v),
    onSuccess: ({ token, user }) => {
      setSession(token, user);
      form.reset();
      toast.success(t("Password changed"), { description: t("Other devices were signed out.") });
    },
    onError: (err) => {
      const field = err instanceof ApiError ? err.details?.[0]?.field : undefined;
      if (field === "currentPassword") form.setError("currentPassword", { message: errorMessage(err) });
      else toast.error(errorMessage(err));
    },
  });

  return (
    <Card data-tour="password">
      <CardHeader>
        <CardTitle>{t("Password")}</CardTitle>
        <CardDescription>{t("Changing it signs you out on every other device.")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit((v) => change.mutate(v))} noValidate className="grid gap-4 sm:grid-cols-2">
          <TextField name="currentPassword" label={t("Current password")} type="password" autoComplete="current-password" register={form.register} error={errors.currentPassword?.message} />
          <TextField name="newPassword" label={t("New password")} type="password" autoComplete="new-password" register={form.register} error={errors.newPassword?.message} hint={t("8+ characters with a letter and a number.")} />
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" loading={change.isPending}>{t("Change password")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
