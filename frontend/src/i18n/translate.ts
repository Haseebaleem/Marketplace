import { formatPrice, type DisplayCurrency, type Locale } from "@marketplace/shared";
import { ar, type ArEntry } from "./ar";

export type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;

const arPlural = new Intl.PluralRules("ar");

/**
 * English is the key: `t("Add to cart")`. Arabic comes from the dictionary
 * in ./ar; a missing entry falls back to the English text (and the i18n
 * test fails, so it gets noticed).
 */
export const translate = (locale: Locale, key: string, vars?: Vars): string => {
  if (locale === "en") return fill(key, vars);
  const entry = ar[key];
  if (entry === undefined) return fill(key, vars);
  if (typeof entry === "string") return fill(entry, vars);
  const count = Number(vars?.count ?? 0);
  return fill(entry[arPlural.select(count) as keyof Exclude<ArEntry, string>] ?? entry.other, vars);
};

/**
 * Counted phrases. English picks one/other; Arabic has six plural forms,
 * stored under the English "other" text.
 */
export const translatePlural = (locale: Locale, count: number, one: string, other: string, vars?: Vars) => {
  const all = { ...vars, count };
  if (locale === "en") return fill(count === 1 ? one : other, all);
  return translate(locale, other, all);
};

const DATE_LOCALE: Record<Locale, string> = { ar: "ar-SA-u-nu-latn-ca-gregory", en: "en-GB" };

/** One time zone on server and browser, so rendered dates match. */
const TIME_ZONE = "Asia/Riyadh";

export const makeFormatters = (locale: Locale, currency: DisplayCurrency) => {
  const month = locale === "ar" ? "long" : "short";
  const dateFmt = new Intl.DateTimeFormat(DATE_LOCALE[locale], { day: "numeric", month, year: "numeric", timeZone: TIME_ZONE });
  const dateTimeFmt = new Intl.DateTimeFormat(DATE_LOCALE[locale], {
    day: "numeric",
    month,
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  });
  const numberFmt = new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US");
  return {
    locale,
    currency,
    dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const),
    t: (key: string, vars?: Vars) => translate(locale, key, vars),
    tp: (count: number, one: string, other: string, vars?: Vars) => translatePlural(locale, count, one, other, vars),
    /** A SAR amount in the visitor's display currency. */
    money: (sar: string | number | null | undefined) => formatPrice(sar, currency, locale),
    /** Always SAR: what is actually charged. */
    sar: (sar: string | number | null | undefined) => formatPrice(sar, "SAR", locale),
    date: (iso: string | Date) => dateFmt.format(new Date(iso)),
    dateTime: (iso: string | Date) => dateTimeFmt.format(new Date(iso)),
    number: (n: number) => numberFmt.format(n),
  };
};

export type I18n = ReturnType<typeof makeFormatters>;
