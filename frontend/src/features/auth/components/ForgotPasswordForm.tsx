"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, MailCheck } from "lucide-react";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@marketplace/shared";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/I18nProvider";
import { authApi } from "../services/authApi";

export function ForgotPasswordForm() {
  const form = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });
  const request = useMutation({ mutationFn: (v: ForgotPasswordInput) => authApi.forgotPassword(v) });
  const t = useT();

  if (request.isSuccess) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-success/12 text-success">
          <MailCheck className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("Check your email")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("If an account exists for {email}, we sent a link to reset the password. It works once and expires soon.", { email: request.variables.email })}
        </p>
        <Link href="/login" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t("Back to sign in")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("Forgot your password?")}</h1>
        <p className="text-sm text-muted-foreground">{t("Enter your email and we'll send you a link to choose a new one.")}</p>
      </div>
      <form onSubmit={form.handleSubmit((v) => request.mutate(v))} noValidate className="space-y-4">
        <TextField name="email" label={t("Email")} type="email" autoComplete="email" register={form.register} error={form.formState.errors.email?.message} />
        <ErrorAlert error={request.error} />
        <Button type="submit" className="w-full" loading={request.isPending}>{t("Send reset link")}</Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t("Remembered it?")} <Link href="/login" className="font-medium text-primary hover:underline">{t("Sign in")}</Link>
      </p>
    </div>
  );
}
