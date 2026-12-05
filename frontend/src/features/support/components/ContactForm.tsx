"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { contactSchema, type ContactInput } from "@marketplace/shared";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { SelectField } from "@/components/forms/SelectField";
import { TextField } from "@/components/forms/TextField";
import { TextareaField } from "@/components/forms/TextareaField";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useT } from "@/i18n/I18nProvider";
import { supportApi } from "../supportApi";

const TOPICS = ["A question about my order", "Returns and refunds", "Payments", "Selling on Marketplace", "Report a product or seller", "Privacy and my data", "Something else"];

export function ContactForm() {
  const { user } = useCurrentUser();
  const t = useT();
  const form = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", subject: "", message: "" },
    values: user ? { name: user.name, email: user.email, subject: "", message: "" } : undefined,
    resetOptions: { keepDirtyValues: true },
  });
  const send = useMutation({ mutationFn: (v: ContactInput) => supportApi.contact(v) });
  const { errors } = form.formState;

  if (send.isSuccess) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-success/12 text-success"><CheckCircle2 className="size-7" /></span>
        <h2 className="text-xl font-semibold">{t("Message sent")}</h2>
        <p className="max-w-sm text-sm text-muted-foreground">{t("Thanks, we've received your message.")} {t("We usually answer within one working day.")}</p>
        <Button variant="outline" onClick={() => { send.reset(); form.reset(); }}>{t("Send another message")}</Button>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit((v) => send.mutate(v))} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label={t("Your name")} autoComplete="name" register={form.register} error={errors.name?.message} />
        <TextField name="email" label={t("Email")} type="email" autoComplete="email" register={form.register} error={errors.email?.message} />
      </div>
      <SelectField name="subject" control={form.control} label={t("Topic")} placeholder={t("Choose a topic")} options={TOPICS.map((topic) => ({ value: topic, label: t(topic) }))} />
      <TextareaField name="message" label={t("Message")} rows={6} register={form.register} error={errors.message?.message} placeholder={t("Tell us what happened. Include your order number if it's about an order.")} maxLength={4000} />
      <ErrorAlert error={send.error} />
      <Button type="submit" size="lg" variant="brand" loading={send.isPending} className="w-full sm:w-auto">{t("Send message")}</Button>
    </form>
  );
}
