"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShoppingBag, Store } from "lucide-react";
import { registerSchema, type RegisterInput } from "@marketplace/shared";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/services/api-client";
import { cn } from "@/utils/cn";
import { useI18n } from "@/i18n/I18nProvider";
import { useSession } from "../hooks/useSession";
import { authApi } from "../services/authApi";

type FormValues = { email: string; password: string; name: string; role: "BUYER" | "SUPPLIER"; storeName?: string };

const ROLES = [
  { value: "BUYER", label: "Buy products", icon: ShoppingBag },
  { value: "SUPPLIER", label: "Sell products", icon: Store },
] as const;

export function RegisterForm() {
  const { signIn } = useSession();
  const params = useSearchParams();
  const next = params.get("next");
  const form = useForm<FormValues, unknown, RegisterInput>({
    resolver: zodResolver(registerSchema) as never,
    // "Sell with us" links open the form with the seller option chosen.
    defaultValues: { role: params.get("role") === "SUPPLIER" ? "SUPPLIER" : "BUYER", email: "", password: "", name: "", storeName: "" },
  });
  const { errors } = form.formState;
  const role = useWatch({ control: form.control, name: "role" });
  const { t, locale } = useI18n();

  const mutation = useMutation({
    mutationFn: (input: RegisterInput) => authApi.register({ ...input, locale }),
    onSuccess: (data) => {
      signIn(data.token, data.user, next);
      toast.success(t("Account created. Welcome, {name}!", { name: data.user.name }));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("Create your account")}</h1>
        <p className="text-sm text-muted-foreground">{t("Shop from independent sellers, or open your own store.")}</p>
      </div>
      <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
        <fieldset className="space-y-1.5">
          <legend className="text-[13px] font-medium">{t("I want to")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {ROLES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={role === value}
                onClick={() => form.setValue("role", value)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors",
                  role === value ? "border-primary bg-primary/8 text-foreground ring-3 ring-primary/15" : "text-muted-foreground hover:bg-accent",
                )}
              >
                <Icon className="size-4" aria-hidden /> {t(label)}
              </button>
            ))}
          </div>
        </fieldset>
        <TextField name="name" label={t("Full name")} autoComplete="name" register={form.register} error={errors.name?.message} />
        {role === "SUPPLIER" && (
          <TextField name="storeName" label={t("Store name")} placeholder={t("My Awesome Store")} hint={t("You will verify your identity with Nafath before listing products.")} register={form.register} error={errors.storeName?.message} />
        )}
        <TextField name="email" label={t("Email")} type="email" autoComplete="email" register={form.register} error={errors.email?.message} />
        <TextField
          name="password"
          label={t("Password")}
          type="password"
          autoComplete="new-password"
          register={form.register}
          error={errors.password?.message}
          hint={t("At least 8 characters, with a letter and a number.")}
        />
        <Button type="submit" className="w-full" loading={mutation.isPending}>{t("Create account")}</Button>
        <p className="text-center text-xs text-muted-foreground">
          {t("By creating an account you agree to our")} <Link href="/terms" className="font-medium text-primary hover:underline">{t("Terms & conditions")}</Link> {t("and")} <Link href="/privacy" className="font-medium text-primary hover:underline">{t("Privacy policy")}</Link>.
        </p>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t("Already have one?")}{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">{t("Sign in")}</Link>
      </p>
    </div>
  );
}
