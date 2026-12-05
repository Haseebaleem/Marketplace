"use client";

import { Check, Globe } from "lucide-react";
import { DISPLAY_CURRENCIES, type DisplayCurrency, type Locale } from "@marketplace/shared";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

const LANGUAGES: Array<{ value: Locale; label: string }> = [
  { value: "ar", label: "العربية" },
  { value: "en", label: "English" },
];

const trigger =
  "inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-60";

/** Switches between Arabic (RTL) and English. Each option is written in its own language. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, switching, t } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(trigger, className)} disabled={switching} aria-label={t("Language")}>
        <Globe className="size-3.5" />
        <span>{locale === "ar" ? "العربية" : "English"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-36">
        {LANGUAGES.map((l) => (
          <DropdownMenuItem key={l.value} onClick={() => setLocale(l.value)}>
            <span lang={l.value} className="flex-1">{l.label}</span>
            {l.value === locale && <Check className="size-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const CURRENCY_LABEL: Record<DisplayCurrency, string> = { SAR: "Saudi riyal (SAR)", USD: "US dollar (USD)" };

/** Display currency. Prices are charged in SAR either way. */
export function CurrencySwitcher({ className }: { className?: string }) {
  const { currency, setCurrency, switching, t } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(trigger, className)} disabled={switching} aria-label={t("Currency")}>
        <span className="num">{currency === "SAR" ? t("SAR") : "USD $"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-48">
        {DISPLAY_CURRENCIES.map((c) => (
          <DropdownMenuItem key={c} onClick={() => setCurrency(c)}>
            <span className="flex-1">{t(CURRENCY_LABEL[c])}</span>
            {c === currency && <Check className="size-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <p className="max-w-56 px-2 py-1.5 text-[11px] leading-snug text-muted-foreground">{t("Prices in USD are approximate. You always pay in Saudi riyals.")}</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
