"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { reviewInputSchema, type ReviewInput, type ReviewView } from "@marketplace/shared";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { FormField } from "@/components/forms/FormField";
import { TextField } from "@/components/forms/TextField";
import { TextareaField } from "@/components/forms/TextareaField";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { reviewsApi } from "../services/reviewsApi";
import { RatingInput } from "./RatingInput";

type FormValues = { productId: string; rating: number; title?: string; body: string };

/** Write or edit a review. `bare`: no card chrome (inside a dialog). */
export function ReviewWriter({ productId, existing, onDone, bare = false }: { productId: string; existing?: ReviewView | null; onDone: () => void; bare?: boolean }) {
  const qc = useQueryClient();
  const t = useT();
  const form = useForm<FormValues, unknown, ReviewInput>({
    resolver: zodResolver(reviewInputSchema) as never,
    defaultValues: { productId, rating: existing?.rating ?? 0, title: existing?.title ?? "", body: existing?.body ?? "" },
  });
  const rating = useWatch({ control: form.control, name: "rating" });
  const save = useMutation({
    mutationFn: (v: ReviewInput) => reviewsApi.save(v),
    onSuccess: () => {
      toast.success(existing ? t("Review updated") : t("Thanks for your review!"));
      void qc.invalidateQueries({ queryKey: ["reviews"] });
      onDone();
    },
  });
  const { errors } = form.formState;
  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className={cn("space-y-4", !bare && "rounded-2xl border bg-card p-5 shadow-elev")}>
      {!bare && <h3 className="font-semibold">{existing ? t("Edit your review") : t("Write a review")}</h3>}
      <FormField id="f-rating" label={t("Your rating")} error={errors.rating?.message}>
        <RatingInput id="f-rating" value={rating} onChange={(v) => form.setValue("rating", v, { shouldValidate: true })} />
      </FormField>
      <TextField name="title" label={t("Headline")} optional register={form.register} error={errors.title?.message} placeholder={t("Sum it up in a few words")} maxLength={120} />
      <TextareaField name="body" label={t("Your review")} register={form.register} error={errors.body?.message} rows={5} placeholder={t("What did you like or dislike? How are you using it?")} maxLength={2000} />
      <ErrorAlert error={save.error} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>{t("Cancel")}</Button>
        <Button type="submit" loading={save.isPending}>{existing ? t("Save changes") : t("Post review")}</Button>
      </div>
    </form>
  );
}
