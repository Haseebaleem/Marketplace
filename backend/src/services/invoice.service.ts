import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import type { InvoiceLineView, InvoiceSummary, InvoiceView, Paginated, PaginationQuery } from "@marketplace/shared";
import { fromCents, toCents } from "@marketplace/shared";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { ZATCA_FIRST_PIH, buildZatcaDocument, type ZatcaSeller } from "../utils/zatca.js";

/**
 * ZATCA simplified tax invoices. The marketplace is the seller of record:
 * the buyer pays it, so it issues one invoice for the paid order and one
 * credit note for each store's part that is later cancelled or refunded.
 *
 * Documents are numbered with one counter (ICV) and chained by hash, so
 * issuing is serialized with a transaction-level advisory lock.
 */

const INVOICE_LOCK = 72_017_001;

export const zatcaSeller = (): ZatcaSeller => ({
  name: env.ZATCA_SELLER_NAME,
  vatNumber: env.ZATCA_VAT_NUMBER,
  crNumber: env.ZATCA_CR_NUMBER,
  street: env.ZATCA_STREET,
  building: env.ZATCA_BUILDING,
  district: env.ZATCA_DISTRICT,
  city: env.ZATCA_CITY,
  postalCode: env.ZATCA_POSTAL_CODE,
});

interface StoredLine {
  name: string;
  quantity: number;
  unitCents: number;
  netCents: number;
  vatCents: number;
  grossCents: number;
  storeName: string | null;
}

type Tx = Prisma.TransactionClient;

const issue = async (
  tx: Tx,
  input: {
    type: "INVOICE" | "CREDIT_NOTE";
    orderId: string;
    subOrderId?: string;
    refInvoice?: { id: string; number: string };
    reason?: string;
    issuedAt: Date;
    buyerName: string;
    lines: Array<{ name: string; quantity: number; grossCents: number; storeName: string | null }>;
  },
) => {
  const last = await tx.invoice.findFirst({ orderBy: { icv: "desc" }, select: { icv: true, hash: true } });
  const icv = (last?.icv ?? 0) + 1;
  const previousHash = last?.hash ?? ZATCA_FIRST_PIH;
  const year = input.issuedAt.getUTCFullYear();
  const number = `${input.type === "INVOICE" ? "INV" : "CN"}-${year}-${String(icv).padStart(6, "0")}`;
  const uuid = randomUUID();
  const doc = buildZatcaDocument({
    type: input.type,
    number,
    uuid,
    icv,
    issuedAt: input.issuedAt,
    previousHash,
    seller: zatcaSeller(),
    buyerName: input.buyerName,
    lines: input.lines,
    billingReference: input.refInvoice?.number,
    reason: input.reason,
  });
  const lines: StoredLine[] = doc.lines.map((l, i) => ({ ...l, storeName: input.lines[i]!.storeName }));
  return tx.invoice.create({
    data: {
      number,
      type: input.type,
      icv,
      uuid,
      orderId: input.orderId,
      subOrderId: input.subOrderId ?? null,
      refInvoiceId: input.refInvoice?.id ?? null,
      reason: input.reason ?? null,
      issuedAt: input.issuedAt,
      totalExclVat: fromCents(doc.netCents),
      vatAmount: fromCents(doc.vatCents),
      totalInclVat: fromCents(doc.grossCents),
      lines: lines as unknown as Prisma.InputJsonValue,
      buyerName: input.buyerName,
      previousHash,
      hash: doc.hash,
      qr: doc.qr,
      xml: doc.xml,
    },
  });
};

/**
 * Brings an order's documents up to date: an invoice once it is paid, a
 * credit note for each store's part cancelled or refunded after that.
 * Safe to call any number of times.
 */
export const syncOrderInvoices = async (orderId: string) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      paidAt: true,
      subOrders: { select: { status: true, invoices: { select: { id: true } } } },
      invoices: { select: { id: true, type: true } },
    },
  });
  if (!order?.paidAt) return;
  const hasInvoice = order.invoices.some((i) => i.type === "INVOICE");
  const missingCredit = order.subOrders.some(
    (s) => (s.status === "CANCELLED" || s.status === "REFUNDED") && s.invoices.length === 0,
  );
  if (hasInvoice && !missingCredit) return;

  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${INVOICE_LOCK})`;
      const full = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          buyer: { select: { name: true } },
          invoices: { select: { id: true, number: true, type: true, subOrderId: true } },
          subOrders: {
            orderBy: { number: "asc" },
            include: {
              supplier: { select: { supplierProfile: { select: { storeName: true } } } },
              items: { orderBy: { productName: "asc" } },
            },
          },
        },
      });
      const paidAt = full.paidAt!;
      const linesOf = (sub: (typeof full.subOrders)[number]) =>
        sub.items.map((it) => ({
          name: it.productName,
          quantity: it.quantity,
          grossCents: toCents(it.productPrice.toFixed(2)) * it.quantity,
          storeName: sub.supplier.supplierProfile?.storeName ?? null,
        }));

      let invoice = full.invoices.find((i) => i.type === "INVOICE");
      if (!invoice) {
        const created = await issue(tx, {
          type: "INVOICE",
          orderId,
          issuedAt: paidAt,
          buyerName: full.buyer.name,
          lines: full.subOrders.flatMap(linesOf),
        });
        invoice = { id: created.id, number: created.number, type: created.type, subOrderId: null };
      }
      for (const sub of full.subOrders) {
        if (sub.status !== "CANCELLED" && sub.status !== "REFUNDED") continue;
        if (full.invoices.some((i) => i.type === "CREDIT_NOTE" && i.subOrderId === sub.id)) continue;
        // eslint-disable-next-line no-await-in-loop -- one chain, in order
        await issue(tx, {
          type: "CREDIT_NOTE",
          orderId,
          subOrderId: sub.id,
          refInvoice: invoice,
          reason: sub.status === "REFUNDED" ? `Refund of ${sub.number}` : `Cancellation of ${sub.number}`,
          issuedAt: sub.refundedAt ?? sub.cancelledAt ?? new Date(),
          buyerName: full.buyer.name,
          lines: linesOf(sub),
        });
      }
    },
    { timeout: 15_000, maxWait: 10_000 },
  );
};

/** Never lets invoicing break an order change; the next read issues what's missing. */
export const syncOrderInvoicesQuietly = async (orderId: string) => {
  try {
    await syncOrderInvoices(orderId);
  } catch (err) {
    logger.error("Issuing ZATCA invoice failed", { orderId, err: err instanceof Error ? err.message : err });
  }
};

// ── Reads ─────────────────────────────────────────────────────────────────

type InvoiceRow = Prisma.InvoiceGetPayload<{
  include: { order: { select: { orderNumber: true } }; refInvoice: { select: { number: true } } };
}>;

const toSummary = (inv: InvoiceRow): InvoiceSummary => ({
  id: inv.id,
  number: inv.number,
  type: inv.type,
  orderId: inv.orderId,
  orderNumber: inv.order.orderNumber,
  issuedAt: inv.issuedAt.toISOString(),
  buyerName: inv.buyerName,
  totalInclVat: inv.totalInclVat.toFixed(2),
  vatAmount: inv.vatAmount.toFixed(2),
});

const toView = async (inv: InvoiceRow): Promise<InvoiceView> => {
  const seller = zatcaSeller();
  const lines = (inv.lines as unknown as StoredLine[]).map<InvoiceLineView>((l) => ({
    name: l.name,
    quantity: l.quantity,
    unitPrice: fromCents(l.unitCents),
    netAmount: fromCents(l.netCents),
    vatRate: "15.00",
    vatAmount: fromCents(l.vatCents),
    totalAmount: fromCents(l.grossCents),
    storeName: l.storeName,
  }));
  return {
    ...toSummary(inv),
    uuid: inv.uuid,
    icv: inv.icv,
    totalExclVat: inv.totalExclVat.toFixed(2),
    reason: inv.reason,
    refInvoiceNumber: inv.refInvoice?.number ?? null,
    lines,
    seller: {
      name: seller.name,
      vatNumber: seller.vatNumber,
      crNumber: seller.crNumber,
      address: [`${seller.building} ${seller.street}`, seller.district, `${seller.city} ${seller.postalCode}`, "Saudi Arabia"].join(", "),
    },
    qr: inv.qr,
    qrSvg: await QRCode.toString(inv.qr, { type: "svg", errorCorrectionLevel: "M", margin: 1 }),
    hash: inv.hash,
    previousHash: inv.previousHash,
  };
};

const INCLUDE = { order: { select: { orderNumber: true } }, refInvoice: { select: { number: true } } } as const;

/** The buyer's documents for one of their orders (issues any that are due). */
export const listOrderInvoicesForBuyer = async (buyerId: string, orderId: string): Promise<InvoiceSummary[]> => {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { buyerId: true } });
  if (!order || order.buyerId !== buyerId) throw new NotFoundError("Order not found");
  await syncOrderInvoicesQuietly(orderId);
  const rows = await prisma.invoice.findMany({ where: { orderId }, include: INCLUDE, orderBy: { icv: "asc" } });
  return rows.map(toSummary);
};

export const getInvoiceForBuyer = async (buyerId: string, invoiceId: string): Promise<InvoiceView> => {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: { ...INCLUDE, order: { select: { orderNumber: true, buyerId: true } } } });
  if (!inv) throw new NotFoundError("Invoice not found");
  if (inv.order.buyerId !== buyerId) throw new ForbiddenError("This invoice belongs to another account");
  return toView(inv);
};

export const listInvoices = async (
  query: PaginationQuery & { type?: "INVOICE" | "CREDIT_NOTE"; search?: string },
): Promise<Paginated<InvoiceSummary>> => {
  const where: Prisma.InvoiceWhereInput = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.search
      ? {
          OR: [
            { number: { contains: query.search, mode: "insensitive" } },
            { buyerName: { contains: query.search, mode: "insensitive" } },
            { order: { orderNumber: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.invoice.findMany({ where, include: INCLUDE, orderBy: { icv: "desc" }, ...paginate(query.page, query.limit) }),
    prisma.invoice.count({ where }),
  ]);
  return { data: rows.map(toSummary), pagination: paginationMeta(query.page, query.limit, total) };
};

export const getInvoice = async (invoiceId: string): Promise<InvoiceView> => {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, include: INCLUDE });
  if (!inv) throw new NotFoundError("Invoice not found");
  return toView(inv);
};

export const getInvoiceXml = async (invoiceId: string) => {
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, select: { number: true, xml: true } });
  if (!inv) throw new NotFoundError("Invoice not found");
  return inv;
};

/** Issues documents for paid orders that don't have them yet (backfill). */
export const backfillInvoices = async (limit = 200) => {
  const orders = await prisma.order.findMany({
    where: { paidAt: { not: null } },
    select: { id: true },
    orderBy: { paidAt: "asc" },
    take: limit,
  });
  for (const o of orders) {
    // eslint-disable-next-line no-await-in-loop -- one chain, in order
    await syncOrderInvoicesQuietly(o.id);
  }
};
