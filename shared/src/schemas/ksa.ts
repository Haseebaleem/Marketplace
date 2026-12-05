import { z } from "zod";

// ──────────────────────────────────────────────────────────────────────────
// Language and currency
// ──────────────────────────────────────────────────────────────────────────

export const LOCALES = ["ar", "en"] as const;
export const localeSchema = z.enum(LOCALES);
export type Locale = z.infer<typeof localeSchema>;
export const DEFAULT_LOCALE: Locale = "ar";

/** Prices are stored and charged in SAR. USD is a display conversion only. */
export const BASE_CURRENCY = "SAR" as const;
export const DISPLAY_CURRENCIES = ["SAR", "USD"] as const;
export const currencySchema = z.enum(DISPLAY_CURRENCIES);
export type DisplayCurrency = z.infer<typeof currencySchema>;

/** The riyal has been pegged to the dollar at 3.75 since 1986. */
export const SAR_PER_USD = 3.75;

/** KSA standard VAT rate. Every listed price already includes it. */
export const VAT_RATE = 0.15;

/** The VAT inside a VAT-inclusive SAR amount, rounded to the halala. */
export const vatPortion = (totalSar: string | number): string => {
  const halalas = Math.round(Number(totalSar) * 100);
  return (Math.round((halalas * VAT_RATE) / (1 + VAT_RATE)) / 100).toFixed(2);
};

export const sarToDisplay = (sar: number, currency: DisplayCurrency): number =>
  currency === "USD" ? sar / SAR_PER_USD : sar;

export const displayToSar = (amount: number, currency: DisplayCurrency): number =>
  currency === "USD" ? amount * SAR_PER_USD : amount;

/**
 * Formats a SAR amount for display in the chosen currency and language.
 * Digits stay Latin in Arabic too: that is what Saudi shops and banks print.
 */
export const formatPrice = (
  sar: string | number | null | undefined,
  currency: DisplayCurrency = "SAR",
  locale: Locale = "en",
): string => {
  const n = typeof sar === "number" ? sar : Number(sar ?? 0);
  const value = sarToDisplay(Number.isFinite(n) ? n : 0, currency);
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-SA", {
    style: "currency",
    currency,
    // "ر.س" in Arabic, "SAR" in English: how Saudi shops print the riyal.
    currencyDisplay: currency === "SAR" && locale === "en" ? "code" : "symbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

export const preferencesSchema = z.object({ locale: localeSchema });
export type PreferencesInput = z.infer<typeof preferencesSchema>;

// ──────────────────────────────────────────────────────────────────────────
// Nafath (national single sign-on)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Saudi national IDs (1…) and iqama numbers (2…) are 10 digits with a
 * Luhn check digit at the end.
 */
export const isValidSaudiId = (value: string): boolean => {
  if (!/^[12]\d{9}$/.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const d = Number(value[i]);
    if (i % 2 === 0) {
      const doubled = d * 2;
      sum += Math.floor(doubled / 10) + (doubled % 10);
    } else {
      sum += d;
    }
  }
  return sum % 10 === 0;
};

export const nationalIdSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)))
  .pipe(
    z
      .string()
      .regex(/^\d{10}$/, "National ID or Iqama number must be 10 digits")
      .refine((v) => /^[12]/.test(v), "National ID starts with 1, Iqama number with 2")
      .refine(isValidSaudiId, "This National ID or Iqama number is not valid"),
  );

export const nafathPurposeSchema = z.enum(["LOGIN", "VERIFY"]);
export type NafathPurpose = z.infer<typeof nafathPurposeSchema>;

export const nafathStartSchema = z.object({
  nationalId: nationalIdSchema,
  purpose: nafathPurposeSchema,
});
export type NafathStartInput = z.infer<typeof nafathStartSchema>;

export const nafathSandboxDecisionSchema = z.object({
  approve: z.boolean(),
  /** The number the user picked in the (simulated) Nafath app. */
  random: z.string().regex(/^\d{2}$/).optional(),
});

export type NafathStatus = "WAITING" | "COMPLETED" | "REJECTED" | "EXPIRED";

export interface NafathRequestView {
  id: string;
  purpose: NafathPurpose;
  status: NafathStatus;
  /** The two-digit number the user must choose in the Nafath app. */
  random: string;
  nationalIdLast4: string;
  expiresAt: string;
  /** Sandbox only: lets the page show a simulated Nafath app. */
  sandbox: boolean;
}

// ──────────────────────────────────────────────────────────────────────────
// Payments
// ──────────────────────────────────────────────────────────────────────────

export type PaymentProvider = "mock" | "moyasar";

export interface PaymentSessionResponse {
  /** Hosted checkout page to send the buyer to. */
  url: string;
  paymentId: string;
}

export interface PaymentView {
  id: string;
  provider: string;
  status: "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "REFUNDED";
  amount: string;
  /** Sent back so far: one store's part at a time, or all of it. */
  refundedAmount: string;
  currency: string;
  method: string | null;
  failureNote: string | null;
  createdAt: string;
}

/** What the storefront needs to know about how this deployment is set up. */
export interface PublicConfig {
  paymentProvider: PaymentProvider;
  nafathMode: "sandbox" | "elm" | "off";
  baseCurrency: typeof BASE_CURRENCY;
  vatRate: number;
  sarPerUsd: number;
}
