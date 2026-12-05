"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck, ShoppingBag } from "lucide-react";
import { checkoutSchema, mockPaymentSchema, vatPortion, type CheckoutInput, type MockPaymentInput, type OrderView } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { useCart } from "@/features/cart/hooks/useCart";
import { useCartDrawer } from "@/features/cart/hooks/useCartDrawer";
import { usePublicConfig } from "@/features/identity/hooks/usePublicConfig";
import { AddressFields, EMPTY_ADDRESS } from "@/features/orders/components/AddressFields";
import { AddressView } from "@/features/orders/components/AddressView";
import { CardFields, useCardForm } from "@/features/orders/components/PaymentForm";
import { useBuyerProfile } from "@/features/orders/hooks/useBuyerOrders";
import { buyerApi } from "@/features/orders/services/buyerApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const METHODS = ["mada", "VISA", "Mastercard", "Apple Pay", "STC Pay"];

/** The order exists but paying it failed: shown next to the card form, not as a toast. */
class PaymentStepError extends Error {}

/**
 * One page: shipping address, payment and the order summary. "Pay" places
 * the order (stock is reserved) and pays it straight away. If the payment
 * fails the order stays reserved and the buyer can retry here.
 */
export default function CheckoutPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { cart, isLoading } = useCart();
  const profile = useBuyerProfile().data;
  const provider = usePublicConfig().data?.paymentProvider;
  const openCart = useCartDrawer();
  const { t, money, sar, locale } = useI18n();
  /** Set once the order exists: from then on only the payment is retried. */
  const [placed, setPlaced] = useState<OrderView | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { shippingAddress: { ...EMPTY_ADDRESS, country: "Saudi Arabia" }, saveAddress: true },
  });
  const cardForm = useCardForm();
  const online = provider === "moyasar";

  // Prefill from the saved default address once it loads (unless the buyer already typed).
  useEffect(() => {
    if (!profile || form.formState.isDirty) return;
    form.reset({
      shippingAddress: profile.defaultAddress
        ? { ...EMPTY_ADDRESS, ...profile.defaultAddress }
        : { ...EMPTY_ADDRESS, country: "Saudi Arabia", fullName: profile.name, phone: profile.phone ?? "" },
      saveAddress: !profile.defaultAddress,
    });
  }, [profile, form]);

  const pay = useMutation({
    mutationFn: async ({ address, card }: { address: CheckoutInput; card: MockPaymentInput | null }) => {
      setPayError(null);
      let order = placed;
      if (!order) {
        try {
          order = (await buyerApi.checkout(address)).order;
        } catch (err) {
          // Stock or prices moved: show the cart as it is now.
          void qc.invalidateQueries({ queryKey: queryKeys.cart });
          throw err;
        }
        setPlaced(order);
        qc.removeQueries({ queryKey: queryKeys.cart });
        void qc.invalidateQueries({ queryKey: queryKeys.orders });
      }
      try {
        if (online) {
          const { url } = await buyerApi.paymentSession(order.id, locale);
          window.location.assign(url);
          return { order, redirecting: true };
        }
        return { order: (await buyerApi.pay(order.id, card!)).order, redirecting: false };
      } catch (err) {
        setPayError(errorMessage(err));
        throw new PaymentStepError(errorMessage(err));
      }
    },
    onSuccess: ({ order, redirecting }) => {
      if (redirecting) return;
      qc.setQueryData(queryKeys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: queryKeys.orders });
      toast.success(t("Payment successful"));
      router.replace(`/orders/${order.id}`);
    },
    onError: (err) => {
      if (!(err instanceof PaymentStepError)) toast.error(errorMessage(err));
    },
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const [addressOk, cardOk] = await Promise.all([
      placed ? true : form.trigger(),
      online ? true : cardForm.trigger(),
    ]);
    if (!addressOk || !cardOk) return;
    pay.mutate({
      address: checkoutSchema.parse(form.getValues()),
      card: online ? null : mockPaymentSchema.parse(cardForm.getValues()),
    });
  };

  if (!placed && (isLoading || !cart)) {
    return (
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Skeleton className="h-[420px] rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (!placed && cart && cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState icon={ShoppingBag} title={t("Your cart is empty")} action={<ButtonLink href="/products" size="sm">{t("Browse products")}</ButtonLink>} />
      </div>
    );
  }

  // The summary follows the order once it exists (the cart is empty by then).
  const lines = placed
    ? placed.items.map((i) => ({ id: i.id, quantity: i.quantity, name: i.productName, total: i.lineTotal }))
    : cart!.items.map((i) => ({ id: i.id, quantity: i.quantity, name: i.product.name, total: i.lineTotal }));
  const total = placed ? placed.totalAmount : cart!.subtotal;
  const vat = placed ? placed.vatAmount : vatPortion(cart!.subtotal);
  const hasIssues = !placed && cart!.hasIssues;
  const busy = pay.isPending || (online && pay.isSuccess);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <PageHeader title={t("Checkout")} description={t("Your address and payment, on one page.")} />
      <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {placed ? (
            <Card className="border-success/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-4 text-success" /> {t("Order {number} is reserved", { number: placed.orderNumber })}</CardTitle>
                <CardDescription>{t("Your items are held for you. Only the payment is left.")}</CardDescription>
              </CardHeader>
              <CardContent><AddressView address={placed.shippingAddress} /></CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{t("Shipping address")}</CardTitle>
                <CardDescription>{t("Each seller ships their items to this address.")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <fieldset disabled={busy} className="space-y-5">
                  <AddressFields register={form.register} errors={form.formState.errors} />
                </fieldset>
                <Controller
                  control={form.control}
                  name="saveAddress"
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox checked={Boolean(field.value)} onCheckedChange={field.onChange} aria-label={t("Save as my default address")} />
                      {t("Save as my default address")}
                    </label>
                  )}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Lock className="size-4" /> {t("Payment")}</CardTitle>
              <CardDescription>
                {online
                  ? t("You'll pay on Moyasar's secure page, licensed by the Saudi Central Bank (SAMA). We never see your card details.")
                  : t("Pay by card. Your order is placed and paid in one step.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {payError && (
                <p role="alert" className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>{payError} {t("You can try again with the same or another card.")}</span>
                </p>
              )}
              {!provider ? (
                <Skeleton className="h-40 w-full rounded-lg" />
              ) : online ? (
                <div className="flex flex-wrap gap-1.5" aria-label={t("Payment methods")}>
                  {METHODS.map((m) => (
                    <span key={m} className="rounded-md border bg-card px-2 py-1 text-[11px] font-semibold text-foreground/80">{m}</span>
                  ))}
                </div>
              ) : (
                <CardFields form={cardForm} disabled={busy} />
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader><CardTitle>{t("Order summary")}</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ul className="space-y-2">
              {lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <span className="truncate"><span className="num text-muted-foreground">{l.quantity} ×</span> {l.name}</span>
                  <span className="num"><bdi>{money(l.total)}</bdi></span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between text-muted-foreground"><span>{t("Shipping")}</span><span>{t("Free")}</span></div>
            <div className="flex justify-between border-t pt-3 text-base font-semibold"><span>{t("Total")}</span><span className="num"><bdi>{sar(total)}</bdi></span></div>
            <div className="flex justify-between text-xs text-muted-foreground"><span>{t("Includes VAT (15%)")}</span><span className="num"><bdi>{sar(vat)}</bdi></span></div>
            {hasIssues && (
              <p className="text-warning">
                {t("Some items need attention.")}{" "}
                <button type="button" className="underline" onClick={() => openCart(true)}>{t("Back to cart")}</button>
              </p>
            )}
            <Button type="submit" size="lg" variant="brand" className="w-full" loading={busy} disabled={hasIssues || !provider}>
              {!busy && <Lock />}
              {online ? t("Place order and pay") : t("Pay {amount}", { amount: sar(total) })}
            </Button>
            <p className="flex gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-success" />
              {t("Your items are reserved the moment you place the order.")}
            </p>
            {placed && (
              <Link href={`/orders/${placed.id}`} className="block text-center text-xs text-muted-foreground underline">
                {t("Pay later from your orders")}
              </Link>
            )}
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
