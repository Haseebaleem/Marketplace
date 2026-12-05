import { DEFAULT_LOCALE, type DisplayCurrency, type Locale } from "@marketplace/shared";

export const LOCALE_COOKIE = "locale";
export const CURRENCY_COOKIE = "currency";
/** A year: these are preferences, not sessions. */
export const PREF_MAX_AGE = 60 * 60 * 24 * 365;

export const resolveLocale = (value: string | undefined | null): Locale =>
  value === "en" || value === "ar" ? value : DEFAULT_LOCALE;

export const resolveCurrency = (value: string | undefined | null): DisplayCurrency =>
  value === "USD" ? "USD" : "SAR";

export const dirFor = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

/** Reads a cookie in the browser (null on the server). */
export const readCookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

export const writeCookie = (name: string, value: string) => {
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${PREF_MAX_AGE}; SameSite=Lax${secure}`;
};
