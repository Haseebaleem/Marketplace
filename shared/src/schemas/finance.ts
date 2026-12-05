import { z } from "zod";
import { optionalField } from "./common.js";

// ── Saudi IBAN ────────────────────────────────────────────────────────────

/** "sa03 8000 0000 6080 1016 7519" → "SA0380000000608010167519". */
export const normalizeIban = (v: string) => v.replace(/\s+/g, "").toUpperCase();

/**
 * A Saudi IBAN: SA, two check digits, 22 digits, and a valid ISO 13616
 * mod-97 checksum (catches almost every typo).
 */
export const isValidSaudiIban = (raw: string): boolean => {
  const iban = normalizeIban(raw);
  if (!/^SA\d{22}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const digits = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1;
};

/** "SA0380000000608010167519" → "SA03 •••• •••• •••• •••• 7519". */
export const maskIban = (iban: string) => `${iban.slice(0, 4)} •••• •••• •••• •••• ${iban.slice(-4)}`;

/** Bank details on the store profile; "" clears a field. */
export const supplierBankSchema = z.object({
  iban: z
    .string()
    .transform(normalizeIban)
    .refine((v) => v === "" || isValidSaudiIban(v), "Enter a valid Saudi IBAN (SA followed by 22 digits)")
    .optional(),
  bankName: z.string().trim().max(100).optional(),
  accountHolder: z.string().trim().max(120).optional(),
});
export type SupplierBankInput = z.infer<typeof supplierBankSchema>;

// ── Payouts ───────────────────────────────────────────────────────────────

export const recordPayoutSchema = z.object({
  supplierId: z.uuid(),
  /** The bank transfer's reference, so the payout can be matched to the statement. */
  reference: z.string().trim().min(3, "Enter the bank transfer reference").max(100),
  note: optionalField(z.string().trim().max(500)),
});
export type RecordPayoutInput = z.infer<typeof recordPayoutSchema>;

export interface PayoutLine {
  subOrderId: string;
  orderId: string;
  number: string;
  /** Delivered (owed) or refunded after an earlier payout (taken back). */
  kind: "credit" | "debit";
  gross: string;
  commission: string;
  payout: string;
  /** When it became payable (delivery) or was refunded. */
  date: string | null;
}

/** What a seller is owed right now, and what is still in the return window. */
export interface PayoutBalance {
  supplierId: string;
  storeName: string;
  storeSlug: string;
  bank: { iban: string; bankName: string | null; accountHolder: string | null } | null;
  /** Ready to pay: delivered parts past the hold, minus refunds of paid-out parts. */
  available: { gross: string; commission: string; deductions: string; amount: string; count: number };
  /** Delivered but still inside the return window. */
  held: { amount: string; count: number; nextReleaseAt: string | null };
  paidOutTotal: string;
  lastPayoutAt: string | null;
}

export interface PayoutView {
  id: string;
  number: string;
  supplierId: string;
  storeName: string | null;
  amount: string;
  grossAmount: string;
  commission: string;
  deductions: string;
  reference: string;
  note: string | null;
  /** Masked for display. */
  iban: string;
  bankName: string | null;
  createdAt: string;
  createdBy: string | null;
  lines?: PayoutLine[];
}

export interface SupplierPayoutSummary {
  balance: PayoutBalance;
  holdDays: number;
  /** Parts that make up the available balance and the held one. */
  upcoming: PayoutLine[];
  payouts: PayoutView[];
}

// ── ZATCA e-invoices ──────────────────────────────────────────────────────

export type InvoiceType = "INVOICE" | "CREDIT_NOTE";

export interface InvoiceLineView {
  name: string;
  quantity: number;
  /** Unit price before VAT. */
  unitPrice: string;
  /** Line total before VAT. */
  netAmount: string;
  vatRate: string;
  vatAmount: string;
  /** Line total with VAT. */
  totalAmount: string;
  storeName: string | null;
}

export interface InvoiceSummary {
  id: string;
  number: string;
  type: InvoiceType;
  orderId: string;
  orderNumber: string;
  issuedAt: string;
  buyerName: string;
  totalInclVat: string;
  vatAmount: string;
}

export interface InvoiceView extends InvoiceSummary {
  uuid: string;
  icv: number;
  totalExclVat: string;
  reason: string | null;
  refInvoiceNumber: string | null;
  lines: InvoiceLineView[];
  seller: { name: string; vatNumber: string; crNumber: string; address: string };
  /** Base64 TLV as encoded in the QR code. */
  qr: string;
  /** The QR code as an SVG image. */
  qrSvg: string;
  hash: string;
  previousHash: string;
}
