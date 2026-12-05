"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, KeyRound } from "lucide-react";
import { z } from "zod";
import { passwordSchema } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TextField } from "@/components/forms/TextField";
import { Button, ButtonLink } from "@/components/ui/button";
import { useT } from "@/i18n/I18nProvider";
import { authApi } from "../services/authApi";

const schema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });
  const { errors } = form.formState;
  const reset = useMutation({ mutationFn: (password: string) => authApi.resetPassword({ token, password }) });
  const t = useT();

  if (!token) {
    return (
      <EmptyState
        icon={KeyRound}
        title={t("This reset link is incomplete")}
        description={t("Open the link from your email again, or request a new one.")}
        action={<ButtonLink href="/forgot-password" size="sm">{t("Request a new link")}</ButtonLink>}
      />
    );
  }

  if (reset.isSuccess) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-success/12 text-success">
          <CheckCircle2 className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Password updated")}</h1>
        <p className="text-sm text-muted-foreground">{t("You were signed out everywhere. Sign in with your new password.")}</p>
        <ButtonLink href="/login" className="w-full">{t("Sign in")}</ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("Choose a new password")}</h1>
        <p className="text-sm text-muted-foreground">{t("At least 8 characters, with a letter and a number.")}</p>
      </div>
      <form onSubmit={form.handleSubmit((v) => reset.mutate(v.password))} noValidate className="space-y-4">
        <TextField name="password" label={t("New password")} type="password" autoComplete="new-password" register={form.register} error={errors.password?.message} />
        <TextField name="confirm" label={t("Confirm new password")} type="password" autoComplete="new-password" register={form.register} error={errors.confirm?.message} />
        <ErrorAlert
          error={reset.error}
          action={<Link href="/forgot-password" className="font-medium underline">{t("Get a new link")}</Link>}
        />
        <Button type="submit" className="w-full" loading={reset.isPending}>{t("Update password")}</Button>
      </form>
    </div>
  );
}
