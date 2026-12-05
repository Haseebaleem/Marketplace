import { randomBytes } from "node:crypto";
import type {
  Paginated,
  PaginationQuery,
  PayoutBalance,
  PayoutLine,
  PayoutView,
  RecordPayoutInput,
  SupplierPayoutSummary,
} from "@marketplace/shared";
import { fromCents, maskIban, toCents } from "@marketplace/shared";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { createAuditLog } from "./audit.service.js";

/**
 * Seller payouts. A store's part becomes payable once it is delivered and
 * the return window (PAYOUT_HOLD_DAYS) has passed. An admin sends the bank
 * transfer and records it here, which marks those parts paid out. A part
 * refunded after it was paid out is taken back from the next payout.
 */

type Db = Prisma.TransactionClient | typeof prisma;

const SUB_SELECT = {
  id: true,
  orderId: true,
  number: true,
  status: true,
  subtotal: true,
  commissionAmount: true,
  payoutAmount: true,
  deliveredAt: true,
  refundedAt: true,
} as const;
type SubRow = Prisma.SubOrderGetPayload<{ select: typeof SUB_SELECT }>;

const holdCutoff = () => new Date(Date.now() - env.PAYOUT_HOLD_DAYS * 24 * 60 * 60 * 1000);

const toLine = (s: SubRow, kind: "credit" | "debit"): PayoutLine => ({
  subOrderId: s.id,
  orderId: s.orderId,
  number: s.number,
  kind,
  gross: s.subtotal.toFixed(2),
  commission: s.commissionAmount.toFixed(2),
  payout: s.payoutAmount.toFixed(2),
  date: (kind === "credit" ? s.deliveredAt : s.refundedAt)?.toISOString() ?? null,
});

const cents = (rows: SubRow[], field: "subtotal" | "commissionAmount" | "payoutAmount") =>
  rows.reduce((n, r) => n + toCents(r[field].toFixed(2)), 0);

/** What is owed to one seller now, what is still held, and the parts behind it. */
const openItems = async (db: Db, supplierId: string) => {
  const cutoff = holdCutoff();
  const [delivered, debits] = await Promise.all([
    db.subOrder.findMany({
      where: { supplierId, status: "DELIVERED", payoutId: null },
      select: SUB_SELECT,
      orderBy: { deliveredAt: "asc" },
    }),
    db.subOrder.findMany({
      where: { supplierId, status: "REFUNDED", payoutId: { not: null }, clawbackPayoutId: null },
      select: SUB_SELECT,
      orderBy: { refundedAt: "asc" },
    }),
  ]);
  const credits = delivered.filter((s) => s.deliveredAt && s.deliveredAt <= cutoff);
  const held = delivered.filter((s) => !s.deliveredAt || s.deliveredAt > cutoff);
  return { credits, debits, held };
};

const balanceOf = async (
  db: Db,
  supplier: {
    id: string;
    supplierProfile: { storeName: string; storeSlug: string; iban: string | null; bankName: string | null; accountHolder: string | null } | null;
  },
): Promise<PayoutBalance & { items: Awaited<ReturnType<typeof openItems>> }> => {
  const items = await openItems(db, supplier.id);
  const [paid, last] = await Promise.all([
    db.payout.aggregate({ where: { supplierId: supplier.id }, _sum: { amount: true } }),
    db.payout.findFirst({ where: { supplierId: supplier.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const deductions = cents(items.debits, "payoutAmount");
  const nextHeld = items.held[0]?.deliveredAt;
  const p = supplier.supplierProfile;
  return {
    supplierId: supplier.id,
    storeName: p?.storeName ?? "",
    storeSlug: p?.storeSlug ?? "",
    bank: p?.iban ? { iban: p.iban, bankName: p.bankName, accountHolder: p.accountHolder } : null,
    available: {
      gross: fromCents(cents(items.credits, "subtotal")),
      commission: fromCents(cents(items.credits, "commissionAmount")),
      deductions: fromCents(deductions),
      amount: fromCents(cents(items.credits, "payoutAmount") - deductions),
      count: items.credits.length,
    },
    held: {
      amount: fromCents(cents(items.held, "payoutAmount")),
      count: items.held.length,
      nextReleaseAt: nextHeld ? new Date(nextHeld.getTime() + env.PAYOUT_HOLD_DAYS * 86_400_000).toISOString() : null,
    },
    paidOutTotal: paid._sum.amount?.toFixed(2) ?? "0.00",
    lastPayoutAt: last?.createdAt.toISOString() ?? null,
    items,
  };
};

const SUPPLIER_SELECT = {
  id: true,
  supplierProfile: { select: { storeName: true, storeSlug: true, iban: true, bankName: true, accountHolder: true } },
} as const;

const stripItems = ({ items: _items, ...balance }: Awaited<ReturnType<typeof balanceOf>>): PayoutBalance => balance;

/** Every seller with money owed, held or paid before; the ones owed most first. */
export const listBalances = async (): Promise<{ holdDays: number; balances: PayoutBalance[] }> => {
  const sellers = await prisma.user.findMany({
    where: {
      role: "SUPPLIER",
      OR: [
        { subOrders: { some: { status: "DELIVERED", payoutId: null } } },
        { subOrders: { some: { status: "REFUNDED", payoutId: { not: null }, clawbackPayoutId: null } } },
        { payouts: { some: {} } },
      ],
    },
    select: SUPPLIER_SELECT,
  });
  const balances = await Promise.all(sellers.map(async (s) => stripItems(await balanceOf(prisma, s))));
  balances.sort((a, b) => Number(b.available.amount) - Number(a.available.amount) || Number(b.held.amount) - Number(a.held.amount));
  return { holdDays: env.PAYOUT_HOLD_DAYS, balances };
};

type PayoutRow = Prisma.PayoutGetPayload<{
  include: {
    supplier: { select: { supplierProfile: { select: { storeName: true } } } };
    createdBy: { select: { name: true } };
  };
}>;

const PAYOUT_INCLUDE = {
  supplier: { select: { supplierProfile: { select: { storeName: true } } } },
  createdBy: { select: { name: true } },
} as const;

const toView = (p: PayoutRow, lines?: PayoutLine[]): PayoutView => ({
  id: p.id,
  number: p.number,
  supplierId: p.supplierId,
  storeName: p.supplier.supplierProfile?.storeName ?? null,
  amount: p.amount.toFixed(2),
  grossAmount: p.grossAmount.toFixed(2),
  commission: p.commission.toFixed(2),
  deductions: p.deductions.toFixed(2),
  reference: p.reference,
  note: p.note,
  iban: maskIban(p.iban),
  bankName: p.bankName,
  createdAt: p.createdAt.toISOString(),
  createdBy: p.createdBy.name,
  ...(lines ? { lines } : {}),
});

const payoutNumber = (now: Date) =>
  `PO-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;

/**
 * Records a bank transfer to a seller for everything currently available,
 * and marks those parts paid out. Run under a lock on the seller's profile
 * so two admins can't pay the same parts twice.
 */
export const recordPayout = async (adminId: string, input: RecordPayoutInput, ipAddress: string | null) => {
  const result = await prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "SupplierProfile" WHERE "userId" = ${input.supplierId} FOR UPDATE
      `;
      if (locked.length === 0) throw new NotFoundError("Seller not found");
      const supplier = await tx.user.findUniqueOrThrow({ where: { id: input.supplierId }, select: SUPPLIER_SELECT });
      const balance = await balanceOf(tx, supplier);
      if (!balance.bank) {
        throw new ValidationError("This seller hasn't added their bank details (IBAN) yet");
      }
      const amountCents = toCents(balance.available.amount);
      if (amountCents <= 0) {
        throw new ConflictError(
          balance.available.count === 0 && balance.items.debits.length === 0
            ? "Nothing is ready to pay out to this seller"
            : "Refunds taken back are more than what's owed; nothing to pay out yet",
        );
      }

      const now = new Date();
      const payout = await tx.payout.create({
        data: {
          number: payoutNumber(now),
          supplierId: supplier.id,
          amount: balance.available.amount,
          grossAmount: balance.available.gross,
          commission: balance.available.commission,
          deductions: balance.available.deductions,
          reference: input.reference,
          note: input.note ?? null,
          iban: balance.bank.iban,
          bankName: balance.bank.bankName,
          createdById: adminId,
        },
        include: PAYOUT_INCLUDE,
      });
      const creditIds = balance.items.credits.map((s) => s.id);
      const debitIds = balance.items.debits.map((s) => s.id);
      const credited = await tx.subOrder.updateMany({ where: { id: { in: creditIds }, payoutId: null }, data: { payoutId: payout.id } });
      const debited = await tx.subOrder.updateMany({ where: { id: { in: debitIds }, clawbackPayoutId: null }, data: { clawbackPayoutId: payout.id } });
      if (credited.count !== creditIds.length || debited.count !== debitIds.length) {
        throw new ConflictError("The balance changed while recording; try again");
      }
      const lines = [...balance.items.credits.map((s) => toLine(s, "credit")), ...balance.items.debits.map((s) => toLine(s, "debit"))];
      return { payout: toView(payout, lines), storeName: balance.storeName };
    },
    { timeout: 15_000, maxWait: 10_000 },
  );

  await createAuditLog({
    userId: adminId,
    action: "PAYOUT_RECORDED",
    entityType: "Payout",
    entityId: result.payout.id,
    metadata: {
      number: result.payout.number,
      supplierId: input.supplierId,
      storeName: result.storeName,
      amount: result.payout.amount,
      reference: result.payout.reference,
      parts: result.payout.lines?.length ?? 0,
    },
    ipAddress,
  });
  return result.payout;
};

export const listPayouts = async (query: PaginationQuery & { supplierId?: string }): Promise<Paginated<PayoutView>> => {
  const where: Prisma.PayoutWhereInput = query.supplierId ? { supplierId: query.supplierId } : {};
  const [rows, total] = await Promise.all([
    prisma.payout.findMany({ where, include: PAYOUT_INCLUDE, orderBy: { createdAt: "desc" }, ...paginate(query.page, query.limit) }),
    prisma.payout.count({ where }),
  ]);
  return { data: rows.map((p) => toView(p)), pagination: paginationMeta(query.page, query.limit, total) };
};

/** One payout with the parts it paid and took back; sellers only see their own. */
export const getPayout = async (payoutId: string, supplierId?: string): Promise<PayoutView> => {
  const payout = await prisma.payout.findUnique({
    where: { id: payoutId },
    include: { ...PAYOUT_INCLUDE, credits: { select: SUB_SELECT, orderBy: { deliveredAt: "asc" } }, debits: { select: SUB_SELECT } },
  });
  if (!payout || (supplierId && payout.supplierId !== supplierId)) throw new NotFoundError("Payout not found");
  return toView(payout, [...payout.credits.map((s) => toLine(s, "credit")), ...payout.debits.map((s) => toLine(s, "debit"))]);
};

/** The seller's own view: balance, what's coming, and past payouts. */
export const getSupplierPayouts = async (supplierId: string): Promise<SupplierPayoutSummary> => {
  const supplier = await prisma.user.findUnique({ where: { id: supplierId }, select: SUPPLIER_SELECT });
  if (!supplier) throw new NotFoundError("Seller not found");
  const balance = await balanceOf(prisma, supplier);
  const payouts = await prisma.payout.findMany({
    where: { supplierId },
    include: PAYOUT_INCLUDE,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const { items, ...rest } = balance;
  return {
    balance: rest,
    holdDays: env.PAYOUT_HOLD_DAYS,
    upcoming: [
      ...items.credits.map((s) => toLine(s, "credit")),
      ...items.held.map((s) => toLine(s, "credit")),
      ...items.debits.map((s) => toLine(s, "debit")),
    ],
    payouts: payouts.map((p) => toView(p)),
  };
};
