"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCard, Lock } from "lucide-react";
import { MOCK_DECLINE_CARD, mockPaymentSchema, type MockPaymentInput } from "@marketplace/shared";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/I18nProvider";

export const EMPTY_CARD = { cardNumber: "", expiry: "", cvc: "" };

/** A card form for the demo gateway. */
export const useCardForm = () => useForm({ resolver: zodResolver(mockPaymentSchema), defaultValues: EMPTY_CARD });

/** Card number, expiry and CVC, plus the demo-card hint. */
export function CardFields({ form, disabled }: { form: ReturnType<typeof useCardForm>; disabled?: boolean }) {
  const { errors } = form.formState;
  const t = useT();

  const fillTestCard = () => {
    const opts = { shouldValidate: form.formState.isSubmitted };
    form.setValue("cardNumber", "4242 4242 4242 4242", opts);
    form.setValue("expiry", "12/30", opts);
    form.setValue("cvc", "123", opts);
  };

  return (
    <fieldset disabled={disabled} className="space-y-4">
      <TextField name="cardNumber" label={t("Card number")} inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" register={form.register} error={errors.cardNumber?.message} className="num" />
      <div className="grid grid-cols-2 gap-4">
        <TextField name="expiry" label={t("Expiry")} placeholder="MM/YY" autoComplete="cc-exp" register={form.register} error={errors.expiry?.message} className="num" />
        <TextField name="cvc" label={t("CVC")} inputMode="numeric" autoComplete="cc-csc" placeholder="123" register={form.register} error={errors.cvc?.message} className="num" />
      </div>
      <div className="flex gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
        <CreditCard className="size-4 shrink-0" />
        <p>
          {t("Demo payments only: no real card is charged.")}{" "}
          <button type="button" className="font-medium text-primary underline" onClick={fillTestCard}>{t("Use the test card")}</button>.{" "}
          {t("{card} is always declined.", { card: MOCK_DECLINE_CARD })}
        </p>
      </div>
    </fieldset>
  );
}

/** Stand-alone card form: paying an order that was placed earlier but not paid. */
export function PaymentForm({ amount, onPay, pending }: { amount: string; onPay: (input: MockPaymentInput) => void; pending: boolean }) {
  const form = useCardForm();
  const t = useT();
  return (
    <form onSubmit={form.handleSubmit(onPay)} noValidate className="space-y-4">
      <CardFields form={form} />
      <Button type="submit" variant="brand" className="w-full" loading={pending}>
        {!pending && <Lock />} {t("Pay {amount}", { amount })}
      </Button>
    </form>
  );
}
