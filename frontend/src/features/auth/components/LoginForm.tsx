"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { loginSchema } from "@marketplace/shared";
import { TextField } from "@/components/forms/TextField";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/services/api-client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { NafathFlow, NafathMark } from "@/features/identity/components/NafathFlow";
import { usePublicConfig } from "@/features/identity/hooks/usePublicConfig";
import { useI18n } from "@/i18n/I18nProvider";
import { useState } from "react";
import { useSession } from "../hooks/useSession";
import { authApi } from "../services/authApi";

/** Demo shortcuts: development only, unless a demo deployment opts in. */
const SHOW_DEMO = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true";

const DEMO = [
  // Several demo accounts per role: each click on "Buyer" or "Seller" fills the next one.
  { label: "Buyer", email: "buyer@demo.local", password: "Password123" },
  { label: "Buyer", email: "buyer2@demo.local", password: "Password123" },
  { label: "Buyer", email: "usman@demo.local", password: "Password123" },
  { label: "Seller", email: "northwind@demo.local", password: "Password123" },
  { label: "Seller", email: "urbanthreads@demo.local", password: "Password123" },
  { label: "Seller", email: "homehearth@demo.local", password: "Password123" },
  // A demo deployment seeds its own admin, so it can point this shortcut at it.
  {
    label: "Admin",
    email: process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL || "admin@marketplace.local",
    password: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD || "ChangeMe123!",
  },
];

export function LoginForm() {
  const { signIn } = useSession();
  const next = useSearchParams().get("next");
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { errors } = form.formState;
  const { t } = useI18n();
  const config = usePublicConfig();
  const [nafathOpen, setNafathOpen] = useState(false);
  /** Per role, which demo account its button filled last. */
  const [picked, setPicked] = useState<Record<string, number>>({});
  const accountsFor = (label: string) => DEMO.filter((d) => d.label === label);
  const shortcuts = DEMO.filter((d, i) => DEMO.findIndex((x) => x.label === d.label) === i);

  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      signIn(data.token, data.user, next);
      toast.success(t("Welcome back, {name}", { name: data.user.name }));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("Sign in")}</h1>
        <p className="text-sm text-muted-foreground">{t("Welcome back. Enter your details to continue.")}</p>
      </div>
      {config.data && config.data.nafathMode !== "off" && (
        <>
          <Button type="button" variant="outline" size="lg" className="w-full justify-center gap-3" onClick={() => setNafathOpen(true)}>
            <NafathMark className="size-6 rounded-md" /> {t("Sign in with Nafath")}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> {t("or with email")} <span className="h-px flex-1 bg-border" />
          </div>
          <Dialog open={nafathOpen} onOpenChange={setNafathOpen}>
            <DialogContent size="sm" title={t("Sign in with Nafath")} description={t("Use the Nafath app linked to your National ID or Iqama.")}>
              <NafathFlow
                purpose="LOGIN"
                onSignedIn={(auth) => {
                  setNafathOpen(false);
                  signIn(auth.token, auth.user, next);
                  toast.success(t("Welcome back, {name}", { name: auth.user.name }));
                }}
              />
            </DialogContent>
          </Dialog>
        </>
      )}
      <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate className="space-y-4">
        <TextField name="email" label={t("Email")} type="email" autoComplete="email" register={form.register} error={errors.email?.message} />
        <TextField
          name="password"
          label={t("Password")}
          type="password"
          autoComplete="current-password"
          register={form.register}
          error={errors.password?.message}
          action={<Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">{t("Forgot password?")}</Link>}
        />
        <Button type="submit" className="w-full" loading={mutation.isPending}>{t("Sign in")}</Button>
      </form>
      {SHOW_DEMO && <div className="space-y-2 rounded-xl border border-dashed p-3">
        <p className="text-xs font-medium text-muted-foreground">{t("Demo accounts (after")} <code className="font-mono">npm run seed</code>)</p>
        <div className="flex flex-wrap gap-2">
          {shortcuts.map((d) => (
            <Button
              key={d.label}
              variant="outline"
              size="sm"
              onClick={() => {
                const accounts = accountsFor(d.label);
                const next = ((picked[d.label] ?? -1) + 1) % accounts.length;
                setPicked((p) => ({ ...p, [d.label]: next }));
                const pick = accounts[next]!;
                form.setValue("email", pick.email);
                form.setValue("password", pick.password);
              }}
            >
              {t(d.label)}
              {accountsFor(d.label).length > 1 && picked[d.label] !== undefined && (
                <span className="num text-muted-foreground">{picked[d.label]! + 1}/{accountsFor(d.label).length}</span>
              )}
            </Button>
          ))}
        </div>
      </div>}
      <p className="text-center text-sm text-muted-foreground">
        {t("No account?")}{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-medium text-primary hover:underline">
          {t("Create one")}
        </Link>
      </p>
    </div>
  );
}
