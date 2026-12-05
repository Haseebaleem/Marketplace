import type { Payment } from "../generated/prisma/client.js";
import type { Locale, PaymentSessionResponse, PaymentView } from "@marketplace/shared";
import { fromCents, toCents } from "@marketplace/shared";
import { corsOrigins, env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { PaymentGatewayError, ValidationError } from "../utils/errors.js";
import { createAuditLog } from "./audit.service.js";

/**
 * Moyasar hosted checkout (mada, Visa, Mastercard, Apple Pay, STC Pay).
 *
 * The buyer is sent to a Moyasar invoice page and comes back to the order.
 * Nothing that arrives from the browser or the callback is trusted: every
 * confirmation fetches the invoice from Moyasar with the secret key and
 * checks the amount and currency against what we asked for.
 *
 * Amounts are integers in halalas (1 SAR = 100 halalas).
 */

export interface MoyasarPayment {
  id: string;
  status: string;
  amount: number;
  currency: string;
  invoice_id?: string | null;
  source?: { type?: string; company?: string; message?: string | null } | null;
}

export interface MoyasarInvoice {
  id: string;
  status: string;
  amount: number;
  currency: string;
  url: string;
  payments?: MoyasarPayment[];
}

const moyasar = async <T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> => {
  const key = env.MOYASAR_SECRET_KEY;
  if (!key) throw new PaymentGatewayError("Online payment is not configured");
  let res: Response;
  try {
    res = await fetch(`${env.MOYASAR_API_URL}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        Accept: "application/json",
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    logger.error("Moyasar request failed", { path, err: err instanceof Error ? err.message : err });
    throw new PaymentGatewayError();
  }
  if (!res.ok) {
    let detail: unknown = null;
    try {
      detail = await res.json();
    } catch {
      /* not JSON */
    }
    logger.error("Moyasar returned an error", { path, status: res.status, detail });
    throw new PaymentGatewayError(
      res.status === 401 ? "Online payment is misconfigured. Please contact support." : undefined,
    );
  }
  return (await res.json()) as T;
};

export const moyasarApi = {
  createInvoice: (body: Record<string, unknown>) => moyasar<MoyasarInvoice>("/invoices", { method: "POST", body }),
  getInvoice: (id: string) => moyasar<MoyasarInvoice>(`/invoices/${encodeURIComponent(id)}`),
  refund: (paymentId: string, amount?: number) =>
    moyasar<MoyasarPayment>(`/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: "POST",
      body: amount ? { amount } : {},
    }),
};

export const onlinePaymentsEnabled = () => env.PAYMENT_PROVIDER === "moyasar";

export const toPaymentView = (p: Payment): PaymentView => ({
  id: p.id,
  provider: p.provider,
  status: p.status,
  amount: fromCents(p.amount),
  refundedAmount: fromCents(p.refundedAmount),
  currency: p.currency,
  method: p.method,
  failureNote: p.failureNote,
  createdAt: p.createdAt.toISOString(),
});

export const listPaymentsForOrder = async (orderId: string): Promise<PaymentView[]> => {
  const rows = await prisma.payment.findMany({ where: { orderId }, orderBy: { createdAt: "desc" } });
  return rows.map(toPaymentView);
};

const frontendBase = () => corsOrigins[0] ?? "http://localhost:3000";

/** A pending checkout this recent is reused instead of opening a second invoice. */
const REUSE_MS = 20 * 60_000;

/**
 * Opens (or reuses) a Moyasar invoice for a pending order. The caller has
 * checked ownership, status and expiry.
 */
export const createCheckoutSession = async (
  order: { id: string; orderNumber: string; totalAmount: string; expiresAt: Date },
  locale: Locale,
  actor: { id: string },
  ipAddress: string | null,
): Promise<PaymentSessionResponse> => {
  if (!onlinePaymentsEnabled()) throw new ValidationError("Online payment is not enabled");

  const amount = toCents(order.totalAmount);
  const reusable = await prisma.payment.findFirst({
    where: {
      orderId: order.id,
      status: "PENDING",
      amount,
      checkoutUrl: { not: null },
      createdAt: { gt: new Date(Date.now() - REUSE_MS) },
    },
    orderBy: { createdAt: "desc" },
  });
  if (reusable?.checkoutUrl) return { url: reusable.checkoutUrl, paymentId: reusable.id };

  if (amount < 100) throw new ValidationError("The order total is below the minimum card payment (1 SAR)");

  const back = `${frontendBase()}/orders/${order.id}`;
  const invoice = await moyasarApi.createInvoice({
    amount,
    currency: "SAR",
    description: locale === "ar" ? `طلب رقم ${order.orderNumber}` : `Order ${order.orderNumber}`,
    success_url: `${back}?payment=return`,
    back_url: back,
    ...(env.API_PUBLIC_URL ? { callback_url: `${env.API_PUBLIC_URL}/api/v1/payments/moyasar/callback` } : {}),
    expired_at: order.expiresAt.toISOString(),
    metadata: { order_id: order.id, order_number: order.orderNumber },
  });
  if (invoice.amount !== amount || invoice.currency !== "SAR" || !invoice.url) {
    logger.error("Moyasar invoice does not match the order", { orderId: order.id, invoiceId: invoice.id });
    throw new PaymentGatewayError();
  }

  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      provider: "moyasar",
      providerRef: invoice.id,
      amount,
      currency: "SAR",
      checkoutUrl: invoice.url,
    },
  });
  await createAuditLog({
    userId: actor.id,
    action: "PAYMENT_STARTED",
    entityType: "Order",
    entityId: order.id,
    metadata: { orderNumber: order.orderNumber, provider: "moyasar", invoiceId: invoice.id, amount },
    ipAddress,
  });
  return { url: invoice.url, paymentId: payment.id };
};

export type InvoiceOutcome =
  | { kind: "paid"; paymentId: string; method: string | null }
  | { kind: "pending" }
  | { kind: "failed"; status: "FAILED" | "EXPIRED"; note: string | null };

/** Reads an invoice from Moyasar and decides what it means for us. */
export const readInvoice = async (payment: Pick<Payment, "providerRef" | "amount" | "currency">): Promise<InvoiceOutcome> => {
  const invoice = await moyasarApi.getInvoice(payment.providerRef);
  const settled = (invoice.payments ?? []).find(
    (p) => p.status === "paid" || p.status === "captured",
  );
  if (invoice.status === "paid" || settled) {
    // Amount and currency must be what we asked for, on the invoice and on the payment.
    if (
      invoice.amount !== payment.amount ||
      invoice.currency !== payment.currency ||
      !settled ||
      settled.amount !== payment.amount ||
      settled.currency !== payment.currency
    ) {
      logger.error("Moyasar payment amount mismatch", { invoiceId: invoice.id });
      return { kind: "failed", status: "FAILED", note: "Amount mismatch" };
    }
    return { kind: "paid", paymentId: settled.id, method: settled.source?.company ?? settled.source?.type ?? null };
  }
  if (invoice.status === "expired" || invoice.status === "canceled" || invoice.status === "voided") {
    return { kind: "failed", status: "EXPIRED", note: null };
  }
  const lastFailure = [...(invoice.payments ?? [])].reverse().find((p) => p.status === "failed");
  if (invoice.status === "failed") {
    return { kind: "failed", status: "FAILED", note: lastFailure?.source?.message ?? null };
  }
  // "initiated": the buyer may still pay, possibly after a declined card.
  return { kind: "pending" };
};

/**
 * Sends money for an order back, if it was paid online: `amount` halalas
 * (one store's part) or whatever is left. Called before a status change; a
 * failure stops it, so nothing is marked refunded while the buyer's money is
 * still held.
 */
export const refundOrderPayment = async (
  orderId: string,
  actor: { id: string } | null,
  ipAddress: string | null,
  amount?: number,
): Promise<void> => {
  const paid = await prisma.payment.findFirst({ where: { orderId, status: "PAID" } });
  if (!paid) return; // mock or unpaid orders: nothing to send back
  if (paid.provider !== "moyasar" || !paid.paymentId) return;
  const left = paid.amount - paid.refundedAmount;
  const refund = Math.min(amount ?? left, left);
  if (refund <= 0) return;
  try {
    // Moyasar refunds everything when no amount is given.
    await moyasarApi.refund(paid.paymentId, refund === paid.amount ? undefined : refund);
  } catch (err) {
    await createAuditLog({
      userId: actor?.id ?? null,
      action: "PAYMENT_REFUND_FAILED",
      entityType: "Order",
      entityId: orderId,
      metadata: { paymentId: paid.paymentId },
      ipAddress,
    });
    throw err instanceof PaymentGatewayError
      ? new PaymentGatewayError("The refund could not be sent to the card. Nothing was changed; try again.")
      : err;
  }
  const refundedAmount = paid.refundedAmount + refund;
  await prisma.payment.update({
    where: { id: paid.id },
    data: { refundedAmount, ...(refundedAmount >= paid.amount ? { status: "REFUNDED" } : {}) },
  });
  await createAuditLog({
    userId: actor?.id ?? null,
    action: "PAYMENT_REFUNDED",
    entityType: "Order",
    entityId: orderId,
    metadata: { paymentId: paid.paymentId, amount: refund, refundedTotal: refundedAmount },
    ipAddress,
  });
};

/** Refunds a payment that arrived for an order that can no longer take it. */
export const refundStrayPayment = async (payment: Payment, gatewayPaymentId: string, reason: string) => {
  try {
    await moyasarApi.refund(gatewayPaymentId);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED", refundedAmount: payment.amount, paymentId: gatewayPaymentId, failureNote: reason },
    });
  } catch (err) {
    // Money is held with no order to show for it: this needs a person.
    logger.error("Could not refund a stray payment: refund it from the Moyasar dashboard", {
      paymentId: gatewayPaymentId,
      orderId: payment.orderId,
      reason,
      err: err instanceof Error ? err.message : err,
    });
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "PAID", paymentId: gatewayPaymentId, failureNote: `${reason}; automatic refund failed` },
    });
  }
};

export const findPaymentByRef = (providerRef: string) => prisma.payment.findUnique({ where: { providerRef } });
