/**
 * Money arrives from the API as a decimal string ("12.50") because Prisma
 * serialises Postgres NUMERIC that way. Format for display only — never do
 * arithmetic on the formatted value.
 */
export const formatMoney = (value: string | number | null | undefined): string => {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return new Intl.NumberFormat("en-SA", {
    style: "currency",
    currency: "SAR",
    currencyDisplay: "code",
  }).format(Number.isFinite(n) ? n : 0);
};

/** Integer cents, to keep sums exact when adding many line items. */
export const toCents = (value: string | number): number =>
  Math.round(Number(value) * 100);

export const fromCents = (cents: number): string => (cents / 100).toFixed(2);
