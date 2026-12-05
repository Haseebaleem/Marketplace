"use client";

import { createContext, useContext, useMemo, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { DisplayCurrency, Locale } from "@marketplace/shared";
import { apiFetch } from "@/services/api-client";
import { tokenStore } from "@/services/token-store";
import { CURRENCY_COOKIE, LOCALE_COOKIE, writeCookie } from "./config";
import { makeFormatters, type I18n } from "./translate";

interface I18nContextValue extends I18n {
  setLocale: (locale: Locale) => void;
  setCurrency: (currency: DisplayCurrency) => void;
  switching: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

/**
 * The server decides language and currency from cookies and renders with
 * them; switching writes the cookie and re-renders the server tree.
 */
export function I18nProvider({ locale, currency, children }: { locale: Locale; currency: DisplayCurrency; children: ReactNode }) {
  const router = useRouter();
  const [switching, startTransition] = useTransition();
  const value = useMemo<I18nContextValue>(() => {
    const refresh = () => startTransition(() => router.refresh());
    return {
      ...makeFormatters(locale, currency),
      switching,
      setLocale: (next) => {
        if (next === locale) return;
        writeCookie(LOCALE_COOKIE, next);
        document.documentElement.lang = next;
        document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
        // Signed-in users get emails in the language they browse in.
        if (tokenStore.get()) {
          void apiFetch("/auth/me/preferences", { method: "PATCH", body: { locale: next } }).catch(() => undefined);
        }
        refresh();
      },
      setCurrency: (next) => {
        if (next === currency) return;
        writeCookie(CURRENCY_COOKIE, next);
        refresh();
      },
    };
  }, [locale, currency, switching, router]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n() outside <I18nProvider>");
  return ctx;
};

/** Shorthand for components that only need text. */
export const useT = () => useI18n().t;
