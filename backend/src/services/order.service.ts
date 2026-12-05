import { randomBytes } from "node:crypto";
import { Prisma } from "../generated/prisma/client.js";
import type {
  Address,
  CheckoutInput,
  MockPaymentInput,
  OrderListQuery,
  Locale,
  OrderStatus,
  OrderSummary,
  PaymentSessionResponse,
  OrderView,
  Paginated,
  Role,
  SubOrderView,
  SupplierOrderSummary,
} from "@marketplace/shared";
import {
  CANCELLABLE_STATUSES,
  MOCK_DECLINE_CARD,
  canTransition,
  deriveOrderStatus,
  vatPortion,
  fromCents,
  toCents,
} from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import {
  ConflictError,
  ForbiddenError,
  InsufficientStockError,
  InvalidTransitionError,
  NotFoundError,
  PaymentDeclinedError,
  ValidationError,
  type ErrorDetail,
} from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { isUniqueViolationOn } from "../utils/prismaErrors.js";
import { createAuditLog, type AuditAction } from "./audit.service.js";
import {
  createCheckoutSession,
  findPaymentByRef,
  onlinePaymentsEnabled,
  readInvoice,
  refundOrderPayment,
  refundStrayPayment,
  toPaymentView,
} from "./payment.service.js";
import type { Payment } from "../generated/prisma/client.js";
import {
  enqueueEmail,
  orderPlacedEmail,
  orderStatusEmail,
  supplierNewOrderEmail,
} from "./email.service.js";
import { syncOrderInvoicesQuietly } from "./invoice.service.js";

type Tx = Prisma.TransactionClient;

export interface Actor {
  id: string;
  role: Role;
}

const TX_OPTIONS = { timeout: 15_000, maxWait: 10_000 } as const;

const expiryMs = () => env.ORDER_EXPIRY_HOURS * 60 * 60 * 1000;

/** Cancelled and refunded parts are finished: nothing moves them any more. */
const isClosed = (s: OrderStatus) => s === "CANCELLED" || s === "REFUNDED";

// ──────────────────────────────────────────────────────────────────────────
// Serialisation
// ──────────────────────────────────────────────────────────────────────────

const storeSelect = { supplier: { select: { supplierProfile: { select: { storeName: true, storeSlug: true } } } } } as const;

const orderViewInclude = {
  buyer: { select: { id: true, name: true, email: true, locale: true } },
  items: {
    orderBy: { productName: "asc" },
    include: {
      product: {
        select: {
          slug: true,
          images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  },
  subOrders: { orderBy: { number: "asc" }, include: storeSelect },
  statusHistory: {
    orderBy: { createdAt: "asc" },
    include: { changedBy: { select: { id: true, name: true, role: true } } },
  },
  payments: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.OrderInclude;

type OrderWithView = Prisma.OrderGetPayload<{ include: typeof orderViewInclude }>;
type SubOrderRow = OrderWithView["subOrders"][number];

const toSubOrderView = (s: SubOrderRow, withCommission: boolean): SubOrderView => ({
  id: s.id,
  number: s.number,
  supplierId: s.supplierId,
  storeName: s.supplier.supplierProfile?.storeName ?? null,
  storeSlug: s.supplier.supplierProfile?.storeSlug ?? null,
  status: s.status,
  subtotal: s.subtotal.toFixed(2),
  trackingNumber: s.trackingNumber,
  shippedAt: s.shippedAt?.toISOString() ?? null,
  deliveredAt: s.deliveredAt?.toISOString() ?? null,
  cancelledAt: s.cancelledAt?.toISOString() ?? null,
  refundedAt: s.refundedAt?.toISOString() ?? null,
  commission: withCommission
    ? {
        rate: s.commissionRate.toFixed(4),
        amount: s.commissionAmount.toFixed(2),
        payout: s.payoutAmount.toFixed(2),
      }
    : null,
});

/**
 * The order as one audience sees it. A seller (`onlySupplierId`) sees their
 * store's part as if it were the whole order: its number, status, items,
 * subtotal and history, never the buyer's other stores or the payment.
 */
const toOrderView = (
  order: OrderWithView,
  options: { onlySupplierId?: string; includeBuyer: boolean; includeCommission?: boolean },
): OrderView => {
  const mine = options.onlySupplierId
    ? order.subOrders.find((s) => s.supplierId === options.onlySupplierId)
    : undefined;
  const subOrders = mine ? [mine] : order.subOrders;
  const items = mine ? order.items.filter((i) => i.subOrderId === mine.id) : order.items;
  const stores = new Map(order.subOrders.map((s) => [s.id, s.supplier.supplierProfile?.storeName ?? null]));
  const storeOf = new Map(order.subOrders.map((s) => [s.supplierId, s.supplier.supplierProfile?.storeName ?? null]));
  const status = mine ? mine.status : order.status;
  const total = mine ? mine.subtotal.toFixed(2) : order.totalAmount.toFixed(2);

  return {
    id: order.id,
    orderNumber: mine ? mine.number : order.orderNumber,
    status,
    totalAmount: total,
    shippingAddress: order.shippingAddress as unknown as Address,
    paidAt: order.paidAt?.toISOString() ?? null,
    paymentRef: mine ? null : order.paymentRef,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    expiresAt:
      order.status === "PENDING"
        ? new Date(order.createdAt.getTime() + expiryMs()).toISOString()
        : null,
    items: items.map((i) => ({
      id: i.id,
      productId: i.productId,
      productSlug: i.product?.slug ?? null,
      supplierId: i.supplierId,
      storeName: storeOf.get(i.supplierId) ?? null,
      productName: i.productName,
      productPrice: i.productPrice.toFixed(2),
      quantity: i.quantity,
      lineTotal: fromCents(toCents(i.productPrice.toFixed(2)) * i.quantity),
      imageUrl: i.product?.images[0]?.url ?? null,
      shippedAt: i.shippedAt?.toISOString() ?? null,
      trackingNumber: i.trackingNumber,
      subOrderId: i.subOrderId,
    })),
    subOrders: subOrders.map((s) => toSubOrderView(s, Boolean(options.includeCommission))),
    statusHistory: order.statusHistory
      .filter((h) => !mine || h.subOrderId === null || h.subOrderId === mine.id)
      .map((h) => ({
        id: h.id,
        status: h.status,
        subOrderId: h.subOrderId,
        storeName: h.subOrderId ? (stores.get(h.subOrderId) ?? null) : null,
        notes: h.notes,
        createdAt: h.createdAt.toISOString(),
        changedBy: h.changedBy,
      })),
    buyer: options.includeBuyer ? { id: order.buyer.id, name: order.buyer.name, email: order.buyer.email } : null,
    currency: order.currency,
    vatAmount: vatPortion(total),
    payments: mine ? [] : order.payments.map(toPaymentView),
  };
};

const loadOrderView = async (orderId: string) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: orderViewInclude,
  });
  if (!order) throw new NotFoundError("Order not found");
  return order;
};

// ──────────────────────────────────────────────────────────────────────────
// Checkout
// ──────────────────────────────────────────────────────────────────────────

const generateOrderNumber = (): string => {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const rand = randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
  return `ORD-${ymd}-${rand}`;
};

interface LockedProductRow {
  id: string;
  name: string;
  price: Prisma.Decimal;
  stock: number;
  active: boolean;
  flagged: boolean;
  supplierId: string;
  supplierSuspended: boolean;
}

/** Commission in halalas, rounded half up, on a store's subtotal. */
const commissionFor = (subtotalCents: number, rate: number) => Math.round(subtotalCents * rate);

/**
 * Turns the buyer's cart into a PENDING order, atomically, split into one
 * sub-order per store.
 *
 * Inside one transaction:
 *   1. Lock every product row in the cart with SELECT … FOR UPDATE. Rows are
 *      locked in id order so two concurrent checkouts that share products
 *      always acquire locks in the same order and cannot deadlock.
 *   2. Re-validate availability and stock against the locked rows — the
 *      cart was validated when items were added, but stock may have moved
 *      since then.
 *   3. Decrement stock, create the order and one sub-order per store (with
 *      the commission locked in), snapshot name + price into OrderItem,
 *      write the first status-history row, and clear the cart.
 *
 * A second checkout racing for the last unit blocks on step 1 until the
 * first commits, then sees the decremented stock and fails cleanly with
 * INSUFFICIENT_STOCK instead of overselling.
 */
export const checkout = async (
  buyerId: string,
  input: CheckoutInput,
  ipAddress: string | null,
): Promise<OrderView> => {
  const MAX_ATTEMPTS = 3;
  let orderId: string | null = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS && !orderId; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop -- retry on order-number collision
      orderId = await prisma.$transaction(async (tx) => {
        const cart = await tx.cartItem.findMany({
          where: { buyerId },
          select: { productId: true, quantity: true },
          orderBy: { createdAt: "asc" },
        });
        if (cart.length === 0) {
          throw new ValidationError("Your cart is empty");
        }

        const ids = cart.map((c) => c.productId).sort();
        const locked = await tx.$queryRaw<LockedProductRow[]>`
          SELECT p."id", p."name", p."price", p."stock", p."active", p."flagged",
                 p."supplierId", u."suspended" AS "supplierSuspended"
          FROM "Product" p
          JOIN "User" u ON u."id" = p."supplierId"
          WHERE p."id" IN (${Prisma.join(ids)})
          ORDER BY p."id"
          FOR UPDATE OF p
        `;
        const byId = new Map(locked.map((r) => [r.id, r]));

        const problems: ErrorDetail[] = [];
        for (const line of cart) {
          const p = byId.get(line.productId);
          if (!p || !p.active || p.flagged || p.supplierSuspended) {
            problems.push({
              field: line.productId,
              message: `${p?.name ?? "A product"} is no longer available`,
            });
          } else if (p.stock < line.quantity) {
            problems.push({
              field: line.productId,
              message:
                p.stock === 0
                  ? `${p.name} is out of stock`
                  : `Only ${p.stock} of ${p.name} left (you asked for ${line.quantity})`,
            });
          }
        }
        if (problems.length > 0) {
          throw new InsufficientStockError(
            "Some items in your cart can't be ordered. Update your cart and try again.",
            problems,
          );
        }

        // Group the cart by store, in the order the stores were first carted.
        const stores = new Map<string, Array<{ p: LockedProductRow; quantity: number }>>();
        let totalCents = 0;
        for (const line of cart) {
          const p = byId.get(line.productId)!;
          totalCents += toCents(p.price.toFixed(2)) * line.quantity;
          const lines = stores.get(p.supplierId) ?? [];
          lines.push({ p, quantity: line.quantity });
          stores.set(p.supplierId, lines);
        }
        for (const p of locked) {
          const quantity = cart.find((c) => c.productId === p.id)!.quantity;
          // eslint-disable-next-line no-await-in-loop -- sequential inside the tx, rows already locked
          await tx.product.update({
            where: { id: p.id },
            data: { stock: { decrement: quantity } },
          });
        }

        const orderNumber = generateOrderNumber();
        const order = await tx.order.create({
          data: {
            orderNumber,
            buyerId,
            status: "PENDING",
            totalAmount: fromCents(totalCents),
            shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
            statusHistory: {
              create: {
                status: "PENDING",
                changedById: buyerId,
                notes: "Order placed",
              },
            },
          },
          select: { id: true },
        });

        let n = 0;
        for (const [supplierId, lines] of stores) {
          n += 1;
          const subtotalCents = lines.reduce((sum, l) => sum + toCents(l.p.price.toFixed(2)) * l.quantity, 0);
          const commissionCents = commissionFor(subtotalCents, env.COMMISSION_RATE);
          // eslint-disable-next-line no-await-in-loop -- a handful of stores per order
          await tx.subOrder.create({
            data: {
              number: `${orderNumber}-${n}`,
              orderId: order.id,
              supplierId,
              status: "PENDING",
              subtotal: fromCents(subtotalCents),
              commissionRate: env.COMMISSION_RATE.toFixed(4),
              commissionAmount: fromCents(commissionCents),
              payoutAmount: fromCents(subtotalCents - commissionCents),
              items: {
                create: lines.map(({ p, quantity }) => ({
                  orderId: order.id,
                  productId: p.id,
                  supplierId,
                  productName: p.name,
                  productPrice: p.price,
                  quantity,
                })),
              },
            },
          });
        }

        await tx.cartItem.deleteMany({ where: { buyerId } });

        if (input.saveAddress) {
          await tx.buyerProfile.upsert({
            where: { userId: buyerId },
            create: {
              userId: buyerId,
              defaultAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
              phone: input.shippingAddress.phone,
            },
            update: {
              defaultAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
            },
          });
        }

        return order.id;
      }, TX_OPTIONS);
    } catch (err) {
      const collision = isUniqueViolationOn(err, "orderNumber") || isUniqueViolationOn(err, "number");
      if (collision && attempt < MAX_ATTEMPTS - 1) continue;
      throw err;
    }
  }

  const order = await loadOrderView(orderId!);

  await createAuditLog({
    userId: buyerId,
    action: "ORDER_CREATED",
    entityType: "Order",
    entityId: order.id,
    metadata: {
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount.toFixed(2),
      itemCount: order.items.length,
      stores: order.subOrders.length,
    },
    ipAddress,
  });

  await enqueueEmail({
    to: order.buyer.email,
    ...orderPlacedEmail({
      buyerName: order.buyer.name,
      locale: order.buyer.locale,
      orderId: order.id,
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount.toFixed(2),
      expiryHours: env.ORDER_EXPIRY_HOURS,
      items: order.items.map((i) => ({
        name: i.productName,
        quantity: i.quantity,
        price: i.productPrice.toFixed(2),
      })),
    }),
  });

  return toOrderView(order, { includeBuyer: true });
};

// ──────────────────────────────────────────────────────────────────────────
// State machine
// ──────────────────────────────────────────────────────────────────────────

const AUDIT_ACTION_FOR: Record<OrderStatus, AuditAction> = {
  PENDING: "ORDER_CREATED",
  PAID: "ORDER_PAID",
  PROCESSING: "ORDER_PROCESSED",
  SHIPPED: "ORDER_SHIPPED",
  DELIVERED: "ORDER_DELIVERED",
  CANCELLED: "ORDER_CANCELLED",
  REFUNDED: "ORDER_REFUNDED",
};

interface LockedOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  buyerId: string;
  createdAt: Date;
}

interface LockedSubOrder {
  id: string;
  number: string;
  supplierId: string;
  status: OrderStatus;
  subtotal: Prisma.Decimal;
}

/** Locks the order row for the rest of the transaction and reads its stores' parts. */
const lockOrder = async (tx: Tx, orderId: string) => {
  const rows = await tx.$queryRaw<LockedOrder[]>`
    SELECT "id", "orderNumber", "status", "buyerId", "createdAt" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE
  `;
  const order = rows[0];
  if (!order) throw new NotFoundError("Order not found");
  const subs = await tx.subOrder.findMany({
    where: { orderId },
    orderBy: { number: "asc" },
    select: { id: true, number: true, supplierId: true, status: true, subtotal: true },
  });
  return { order, subs };
};

/** Puts one store's units back on the shelf (cancel / refund). */
const restoreStock = async (tx: Tx, subOrderId: string) => {
  const items = await tx.orderItem.findMany({
    where: { subOrderId },
    select: { productId: true, quantity: true },
    orderBy: { productId: "asc" },
  });
  for (const item of items) {
    // eslint-disable-next-line no-await-in-loop -- inside a transaction, ordered to avoid deadlocks
    await tx.product.update({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }
};

interface TransitionStep {
  to: OrderStatus;
  notes?: string | null;
}

interface SubOrderChange {
  sub: LockedSubOrder;
  steps: TransitionStep[];
}

interface PlanContext {
  order: LockedOrder;
  subs: LockedSubOrder[];
}

interface ChangeOptions {
  orderId: string;
  actor: Actor | null;
  ipAddress?: string | null;
  /** Decides, under the order lock, which stores move and how. Throw to refuse. */
  plan: (ctx: PlanContext) => SubOrderChange[];
  /**
   * The change is to the order as a whole (payment, buyer cancel, expiry):
   * history gets one row per step instead of one per store.
   */
  wholeOrder?: boolean;
  /** Extra writes in the same transaction (payment ref, tracking number). */
  apply?: (tx: Tx, ctx: PlanContext) => Promise<void>;
}

interface AppliedChange {
  subOrderId: string;
  number: string;
  supplierId: string;
  subtotal: string;
  from: OrderStatus;
  steps: TransitionStep[];
}

/**
 * The one path that changes statuses. Locks the order, lets `plan` pick the
 * stores and steps, checks every step against ORDER_TRANSITIONS, stamps the
 * sub-orders, restores stock for cancelled/refunded stores, records history
 * and re-derives the order's own status from its stores.
 */
const changeOrder = async ({ orderId, actor, ipAddress = null, plan, wholeOrder = false, apply }: ChangeOptions) => {
  const result = await prisma.$transaction(async (tx) => {
    const ctx = await lockOrder(tx, orderId);
    const changes = plan(ctx);
    if (changes.length === 0) throw new InvalidTransitionError("Nothing on this order can make that change");

    const now = new Date();
    const after = new Map(ctx.subs.map((s) => [s.id, s.status]));
    for (const { sub, steps } of changes) {
      let current = sub.status;
      for (const step of steps) {
        if (!canTransition(current, step.to)) {
          throw new InvalidTransitionError(`Cannot move ${sub.number} from ${current} to ${step.to}`);
        }
        current = step.to;
      }
      const reached = new Set(steps.map((s) => s.to));
      // eslint-disable-next-line no-await-in-loop -- a handful of stores per order
      await tx.subOrder.update({
        where: { id: sub.id },
        data: {
          status: current,
          ...(reached.has("SHIPPED") ? { shippedAt: now } : {}),
          ...(reached.has("DELIVERED") ? { deliveredAt: now } : {}),
          ...(reached.has("CANCELLED") ? { cancelledAt: now } : {}),
          ...(reached.has("REFUNDED") ? { refundedAt: now } : {}),
        },
      });
      if (reached.has("SHIPPED")) {
        // eslint-disable-next-line no-await-in-loop -- same store
        await tx.orderItem.updateMany({ where: { subOrderId: sub.id, shippedAt: null }, data: { shippedAt: now } });
      }
      if (isClosed(current)) {
        // eslint-disable-next-line no-await-in-loop -- same store
        await restoreStock(tx, sub.id);
      }
      after.set(sub.id, current);
    }

    if (apply) await apply(tx, ctx);

    const history = wholeOrder
      ? changes[0]!.steps.map((step) => ({ orderId, subOrderId: null, step }))
      : changes.flatMap(({ sub, steps }) => steps.map((step) => ({ orderId, subOrderId: sub.id, step })));
    for (const h of history) {
      // eslint-disable-next-line no-await-in-loop -- preserve history order
      await tx.orderStatusHistory.create({
        data: {
          orderId: h.orderId,
          subOrderId: h.subOrderId,
          status: h.step.to,
          changedById: actor?.id ?? null,
          notes: h.step.notes ?? null,
        },
      });
    }

    const orderStatus = deriveOrderStatus([...after.values()]);
    if (orderStatus !== ctx.order.status) {
      await tx.order.update({ where: { id: orderId }, data: { status: orderStatus } });
    }

    return {
      from: ctx.order.status,
      to: orderStatus,
      changes: changes.map<AppliedChange>(({ sub, steps }) => ({
        subOrderId: sub.id,
        number: sub.number,
        supplierId: sub.supplierId,
        subtotal: sub.subtotal.toFixed(2),
        from: sub.status,
        steps,
      })),
    };
  }, TX_OPTIONS);

  // ZATCA: an invoice when the order is paid, a credit note per closed store.
  if (result.changes.some((c) => c.steps.some((s) => s.to === "PAID" || isClosed(s.to)))) {
    await syncOrderInvoicesQuietly(orderId);
  }

  const order = await loadOrderView(orderId);
  const storeName = (supplierId: string) =>
    order.subOrders.find((s) => s.supplierId === supplierId)?.supplier.supplierProfile?.storeName ?? null;

  if (wholeOrder) {
    const steps = result.changes[0]!.steps;
    for (const step of steps) {
      // eslint-disable-next-line no-await-in-loop -- audit order matters
      await createAuditLog({
        userId: actor?.id ?? null,
        action: AUDIT_ACTION_FOR[step.to],
        entityType: "Order",
        entityId: orderId,
        metadata: {
          orderNumber: order.orderNumber,
          from: result.from,
          to: step.to,
          ...(step.notes ? { notes: step.notes } : {}),
          ...(actor ? {} : { system: true }),
        },
        ipAddress,
      });
    }
    const last = steps[steps.length - 1]!;
    await enqueueEmail({
      to: order.buyer.email,
      ...orderStatusEmail({
        buyerName: order.buyer.name,
        locale: order.buyer.locale,
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount.toFixed(2),
        status: last.to,
        notes: last.notes ?? null,
      }),
    });
  } else {
    for (const change of result.changes) {
      for (const step of change.steps) {
        // eslint-disable-next-line no-await-in-loop -- audit order matters
        await createAuditLog({
          userId: actor?.id ?? null,
          action: AUDIT_ACTION_FOR[step.to],
          entityType: "Order",
          entityId: orderId,
          metadata: {
            orderNumber: order.orderNumber,
            subOrderNumber: change.number,
            from: change.from,
            to: step.to,
            ...(step.notes ? { notes: step.notes } : {}),
            ...(actor ? {} : { system: true }),
          },
          ipAddress,
        });
      }
      const last = change.steps[change.steps.length - 1]!;
      const store = storeName(change.supplierId);
      // eslint-disable-next-line no-await-in-loop -- one email per store that moved
      await enqueueEmail({
        to: order.buyer.email,
        ...orderStatusEmail({
          buyerName: order.buyer.name,
          locale: order.buyer.locale,
          orderId: order.id,
          orderNumber: change.number,
          totalAmount: change.subtotal,
          status: last.to,
          notes: [store, last.notes].filter(Boolean).join(": ") || null,
        }),
      });
    }
  }

  return { order, changes: result.changes };
};

/** Halalas paid for these stores' parts (a part still PENDING was never paid). */
const paidCents = (subs: Array<{ status: OrderStatus; subtotal: Prisma.Decimal }>) =>
  subs.filter((s) => s.status !== "PENDING").reduce((n, s) => n + toCents(s.subtotal.toFixed(2)), 0);

/**
 * Runs `plan` once without the lock to see what would close, sends that
 * money back first, then makes the change under the lock. A refund that
 * fails stops the change, so nothing is marked cancelled while the buyer's
 * money is still held.
 */
const refundThenChange = async (options: ChangeOptions) => {
  const order = await prisma.order.findUnique({
    where: { id: options.orderId },
    select: { id: true, orderNumber: true, status: true, buyerId: true, createdAt: true },
  });
  if (!order) throw new NotFoundError("Order not found");
  const subs = await prisma.subOrder.findMany({
    where: { orderId: order.id },
    orderBy: { number: "asc" },
    select: { id: true, number: true, supplierId: true, status: true, subtotal: true },
  });
  const changes = options.plan({ order, subs });
  if (changes.length === 0) throw new InvalidTransitionError("Nothing on this order can make that change");
  for (const { sub, steps } of changes) {
    let current = sub.status;
    for (const step of steps) {
      if (!canTransition(current, step.to)) {
        throw new InvalidTransitionError(`Cannot move ${sub.number} from ${current} to ${step.to}`);
      }
      current = step.to;
    }
  }
  const cents = paidCents(changes.map((c) => c.sub));
  if (cents > 0) await refundOrderPayment(order.id, options.actor, options.ipAddress ?? null, cents);
  return changeOrder(options);
};

const assertBuyerOwns = (buyerId: string, order: { buyerId: string }) => {
  // 404 rather than 403 so order ids can't be probed.
  if (order.buyerId !== buyerId) throw new NotFoundError("Order not found");
};

const findSub = (subs: LockedSubOrder[], subOrderId: string) => {
  const sub = subs.find((s) => s.id === subOrderId);
  if (!sub) throw new NotFoundError("Order not found");
  return sub;
};

/** Every store's part that is still open, all moved by the same steps. */
const allOpen = (subs: LockedSubOrder[], steps: TransitionStep[]) =>
  subs.filter((s) => !isClosed(s.status)).map((sub) => ({ sub, steps }));

const isExpired = (createdAt: Date) => Date.now() - createdAt.getTime() > expiryMs();

// ──────────────────────────────────────────────────────────────────────────
// Buyer actions
// ──────────────────────────────────────────────────────────────────────────

/**
 * Mock payment gateway. Card MOCK_DECLINE_CARD always declines; anything
 * else that passes schema validation is approved.
 */
export const payOrder = async (
  buyer: Actor,
  orderId: string,
  payment: MockPaymentInput,
  ipAddress: string | null,
): Promise<OrderView> => {
  if (onlinePaymentsEnabled()) {
    throw new ForbiddenError("Pay through the secure payment page");
  }
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { buyerId: true, status: true, createdAt: true, orderNumber: true },
  });
  if (!order || order.buyerId !== buyer.id) {
    throw new NotFoundError("Order not found");
  }
  if (order.status !== "PENDING") {
    throw new InvalidTransitionError(`Order is already ${order.status.toLowerCase()}`);
  }
  if (isExpired(order.createdAt)) {
    await expireOrder(orderId).catch(() => undefined);
    throw new InvalidTransitionError(
      "This order expired before payment and has been cancelled",
    );
  }

  if (payment.cardNumber === MOCK_DECLINE_CARD) {
    await createAuditLog({
      userId: buyer.id,
      action: "PAYMENT_FAILED",
      entityType: "Order",
      entityId: orderId,
      metadata: { orderNumber: order.orderNumber, last4: payment.cardNumber.slice(-4) },
      ipAddress,
    });
    throw new PaymentDeclinedError("Your card was declined. Try a different card.");
  }

  const paymentRef = `mock_${randomBytes(8).toString("hex")}`;
  const { order: updated } = await changeOrder({
    orderId,
    actor: buyer,
    ipAddress,
    wholeOrder: true,
    plan: ({ order: locked, subs }) => {
      assertBuyerOwns(buyer.id, locked);
      if (locked.status !== "PENDING") {
        throw new InvalidTransitionError(`Order is already ${locked.status.toLowerCase()}`);
      }
      if (isExpired(locked.createdAt)) {
        throw new InvalidTransitionError("This order expired before payment");
      }
      return allOpen(subs, [{ to: "PAID", notes: `Paid with card ending ${payment.cardNumber.slice(-4)}` }]);
    },
    apply: async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { paidAt: new Date(), paymentRef },
      });
    },
  });

  await notifySuppliersOfPaidOrder(updated);
  return toOrderView(updated, { includeBuyer: true });
};

// ──────────────────────────────────────────────────────────────────────────
// Online payment (Moyasar)
// ──────────────────────────────────────────────────────────────────────────

/** Sends the buyer to the hosted payment page for a pending order. */
export const startOnlinePayment = async (
  buyer: Actor,
  orderId: string,
  locale: Locale,
  ipAddress: string | null,
): Promise<PaymentSessionResponse> => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, buyerId: true, status: true, createdAt: true, orderNumber: true, totalAmount: true },
  });
  if (!order || order.buyerId !== buyer.id) throw new NotFoundError("Order not found");
  if (order.status !== "PENDING") {
    throw new InvalidTransitionError(`Order is already ${order.status.toLowerCase()}`);
  }
  if (isExpired(order.createdAt)) {
    await expireOrder(orderId).catch(() => undefined);
    throw new InvalidTransitionError("This order expired before payment and has been cancelled");
  }
  return createCheckoutSession(
    {
      id: order.id,
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount.toFixed(2),
      expiresAt: new Date(order.createdAt.getTime() + expiryMs()),
    },
    locale,
    buyer,
    ipAddress,
  );
};

class AlreadySettled extends Error {}

/**
 * Asks Moyasar what happened to one checkout and applies it. Safe to run
 * any number of times, from the buyer's return, the callback or the job.
 */
const settlePayment = async (payment: Payment, ipAddress: string | null): Promise<void> => {
  if (payment.status !== "PENDING") return;
  const outcome = await readInvoice(payment);

  if (outcome.kind === "pending") return;
  if (outcome.kind === "failed") {
    const { count } = await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: outcome.status, failureNote: outcome.note },
    });
    if (count === 1 && outcome.status === "FAILED") {
      await createAuditLog({
        userId: null,
        action: "PAYMENT_FAILED",
        entityType: "Order",
        entityId: payment.orderId,
        metadata: { provider: payment.provider, invoiceId: payment.providerRef, ...(outcome.note ? { note: outcome.note } : {}) },
        ipAddress,
      });
    }
    return;
  }

  const method = outcome.method ? outcome.method.toLowerCase() : null;
  try {
    const { order: updated } = await changeOrder({
      orderId: payment.orderId,
      actor: null,
      ipAddress,
      wholeOrder: true,
      // The money is taken: a pending order accepts it even past its expiry time.
      plan: ({ order, subs }) => {
        if (order.status !== "PENDING") throw new InvalidTransitionError("Order is no longer payable");
        return allOpen(subs, [{ to: "PAID", notes: `Paid online${method ? ` (${method})` : ""}` }]);
      },
      apply: async (tx) => {
        const { count } = await tx.payment.updateMany({
          where: { id: payment.id, status: "PENDING" },
          data: { status: "PAID", paymentId: outcome.paymentId, method },
        });
        if (count !== 1) throw new AlreadySettled();
        await tx.order.update({
          where: { id: payment.orderId },
          data: { paidAt: new Date(), paymentRef: outcome.paymentId },
        });
      },
    });
    await notifySuppliersOfPaidOrder(updated);
  } catch (err) {
    if (err instanceof AlreadySettled) return;
    if (!(err instanceof InvalidTransitionError)) throw err;
    // The order was paid through another checkout, or cancelled meanwhile:
    // this money has nowhere to go, so it goes back.
    const fresh = await prisma.payment.findUnique({ where: { id: payment.id } });
    if (fresh?.status !== "PENDING") return;
    await refundStrayPayment(fresh, outcome.paymentId, "Order was no longer awaiting payment");
  }
};

/** The buyer is back from the payment page: settle every open checkout. */
export const verifyOnlinePayment = async (
  buyer: Actor,
  orderId: string,
  ipAddress: string | null,
): Promise<OrderView> => {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { buyerId: true } });
  if (!order || order.buyerId !== buyer.id) throw new NotFoundError("Order not found");
  const open = await prisma.payment.findMany({ where: { orderId, status: "PENDING" } });
  for (const payment of open) {
    // eslint-disable-next-line no-await-in-loop -- usually one
    await settlePayment(payment, ipAddress);
  }
  return toOrderView(await loadOrderView(orderId), { includeBuyer: true });
};

/** Moyasar's server-to-server notice. Only a hint: the invoice is re-read. */
export const handleGatewayCallback = async (invoiceId: string, ipAddress: string | null) => {
  const payment = await findPaymentByRef(invoiceId);
  if (!payment) return false;
  await settlePayment(payment, ipAddress);
  return true;
};

/**
 * Settles checkouts whose buyer never came back (closed the tab after
 * paying). Runs from the background job, before unpaid orders expire.
 */
export const reconcilePendingPayments = async (): Promise<number> => {
  if (!onlinePaymentsEnabled()) return 0;
  const open = await prisma.payment.findMany({
    where: {
      status: "PENDING",
      createdAt: { lt: new Date(Date.now() - 2 * 60_000), gt: new Date(Date.now() - expiryMs() - 24 * 60 * 60_000) },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  let settled = 0;
  for (const payment of open) {
    try {
      // eslint-disable-next-line no-await-in-loop -- gentle on the gateway
      await settlePayment(payment, null);
      settled += 1;
    } catch (err) {
      logger.error("Could not reconcile payment", {
        paymentId: payment.id,
        err: err instanceof Error ? err.message : err,
      });
    }
  }
  return settled;
};

/** Each store gets its own email with only its own items. */
const notifySuppliersOfPaidOrder = async (order: OrderWithView) => {
  const suppliers = await prisma.user.findMany({
    where: { id: { in: order.subOrders.map((s) => s.supplierId) } },
    select: { id: true, name: true, email: true, locale: true },
  });
  for (const s of suppliers) {
    const sub = order.subOrders.find((x) => x.supplierId === s.id)!;
    // eslint-disable-next-line no-await-in-loop -- small fan-out
    await enqueueEmail({
      to: s.email,
      ...supplierNewOrderEmail({
        supplierName: s.name,
        locale: s.locale,
        orderId: order.id,
        orderNumber: sub.number,
        items: order.items
          .filter((i) => i.subOrderId === sub.id)
          .map((i) => ({ name: i.productName, quantity: i.quantity })),
      }),
    });
  }
};

/**
 * The buyer cancels the whole order: before payment, or after it while no
 * seller has started preparing. Paid orders are refunded in full.
 */
export const cancelOrderByBuyer = async (
  buyer: Actor,
  orderId: string,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  const { order } = await refundThenChange({
    orderId,
    actor: buyer,
    ipAddress,
    wholeOrder: true,
    plan: ({ order: locked, subs }) => {
      assertBuyerOwns(buyer.id, locked);
      const open = subs.filter((s) => !isClosed(s.status));
      if (open.length === 0 || open.some((s) => s.status !== "PENDING" && s.status !== "PAID")) {
        throw new InvalidTransitionError(
          "Orders can only be cancelled before the seller starts processing them",
        );
      }
      return allOpen(subs, [{ to: "CANCELLED", notes: notes ?? "Cancelled by buyer" }]);
    },
  });
  return toOrderView(order, { includeBuyer: true });
};

/**
 * The buyer drops one store's part of a paid order before that store starts
 * preparing it. That store's amount goes back to the card.
 */
export const cancelSubOrderByBuyer = async (
  buyer: Actor,
  orderId: string,
  subOrderId: string,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  const { order } = await refundThenChange({
    orderId,
    actor: buyer,
    ipAddress,
    plan: ({ order: locked, subs }) => {
      assertBuyerOwns(buyer.id, locked);
      const sub = findSub(subs, subOrderId);
      if (sub.status === "PENDING") {
        throw new InvalidTransitionError("Pay for the order or cancel all of it; a part can be cancelled once paid");
      }
      if (sub.status !== "PAID") {
        throw new InvalidTransitionError("This store has already started on your items and can't be cancelled");
      }
      return [{ sub, steps: [{ to: "CANCELLED", notes: notes ?? "Cancelled by buyer" }] }];
    },
  });
  return toOrderView(order, { includeBuyer: true });
};

/**
 * The buyer confirms delivery: of one store's parcel, or of every parcel
 * that has been shipped so far.
 */
export const confirmDelivery = async (
  buyer: Actor,
  orderId: string,
  ipAddress: string | null,
  subOrderId?: string,
): Promise<OrderView> => {
  const { order } = await changeOrder({
    orderId,
    actor: buyer,
    ipAddress,
    plan: ({ order: locked, subs }) => {
      assertBuyerOwns(buyer.id, locked);
      const targets = subOrderId ? [findSub(subs, subOrderId)] : subs.filter((s) => s.status === "SHIPPED");
      if (targets.length === 0) throw new InvalidTransitionError("Nothing on this order has shipped yet");
      return targets.map((sub) => ({ sub, steps: [{ to: "DELIVERED", notes: "Delivery confirmed by buyer" }] }));
    },
  });
  return toOrderView(order, { includeBuyer: true });
};

export const listBuyerOrders = async (
  buyerId: string,
  query: OrderListQuery,
): Promise<Paginated<OrderSummary>> => {
  const where: Prisma.OrderWhereInput = {
    buyerId,
    ...(query.status ? { status: query.status } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: { items: { select: { quantity: true } }, _count: { select: { subOrders: true } } },
    }),
    prisma.order.count({ where }),
  ]);
  return {
    data: rows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      totalAmount: o.totalAmount.toFixed(2),
      itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
      storeCount: o._count.subOrders,
      createdAt: o.createdAt.toISOString(),
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const getOrderForBuyer = async (
  buyerId: string,
  orderId: string,
): Promise<OrderView> => {
  const order = await loadOrderView(orderId);
  if (order.buyerId !== buyerId) throw new NotFoundError("Order not found");
  return toOrderView(order, { includeBuyer: true });
};

// ──────────────────────────────────────────────────────────────────────────
// Supplier actions
// ──────────────────────────────────────────────────────────────────────────

/** A seller's orders are their sub-orders: their number, status and share. */
export const listSupplierOrders = async (
  supplierId: string,
  query: OrderListQuery,
): Promise<Paginated<SupplierOrderSummary>> => {
  const where: Prisma.SubOrderWhereInput = {
    supplierId,
    ...(query.status ? { status: query.status } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.subOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: {
        order: { select: { buyer: { select: { id: true, name: true } } } },
        items: { select: { quantity: true } },
      },
    }),
    prisma.subOrder.count({ where }),
  ]);
  return {
    data: rows.map((s) => ({
      id: s.orderId,
      subOrderId: s.id,
      orderNumber: s.number,
      status: s.status,
      totalAmount: s.subtotal.toFixed(2),
      itemCount: s.items.reduce((n, i) => n + i.quantity, 0),
      storeCount: 1,
      createdAt: s.createdAt.toISOString(),
      buyer: { id: s.order.buyer.id, name: s.order.buyer.name, email: "" },
      supplierSubtotal: s.subtotal.toFixed(2),
      commissionAmount: s.commissionAmount.toFixed(2),
      payoutAmount: s.payoutAmount.toFixed(2),
      allShipped: s.status === "SHIPPED" || s.status === "DELIVERED",
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const getOrderForSupplier = async (
  supplierId: string,
  orderId: string,
): Promise<OrderView> => {
  const order = await loadOrderView(orderId);
  if (!order.subOrders.some((s) => s.supplierId === supplierId)) {
    throw new NotFoundError("Order not found");
  }
  return toOrderView(order, { onlySupplierId: supplierId, includeBuyer: false, includeCommission: true });
};

/** The seller's own part of the order, or 404. */
const supplierSub = (subs: LockedSubOrder[], supplierId: string) => {
  const sub = subs.find((s) => s.supplierId === supplierId);
  if (!sub) throw new NotFoundError("Order not found");
  return sub;
};

const notPaidYet = (sub: LockedSubOrder) => {
  if (sub.status === "PENDING") throw new InvalidTransitionError("This order hasn't been paid yet");
};

/** The seller has started preparing their items (optional before shipping). */
export const startSupplierProcessing = async (
  supplier: Actor,
  orderId: string,
  ipAddress: string | null,
): Promise<OrderView> => {
  await changeOrder({
    orderId,
    actor: supplier,
    ipAddress,
    plan: ({ subs }) => {
      const sub = supplierSub(subs, supplier.id);
      notPaidYet(sub);
      if (sub.status !== "PAID") throw new ConflictError(`Your part of this order is already ${sub.status.toLowerCase()}`);
      return [{ sub, steps: [{ to: "PROCESSING", notes: "Seller is preparing the items" }] }];
    },
  });
  return getOrderForSupplier(supplier.id, orderId);
};

/**
 * Multi-vendor fulfilment: each seller ships their own sub-order. The order
 * is PROCESSING while some stores have shipped and others haven't, and
 * SHIPPED once every open store has.
 */
export const shipSupplierItems = async (
  supplier: Actor,
  orderId: string,
  trackingNumber: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  let subOrderId = "";
  const { order, changes } = await changeOrder({
    orderId,
    actor: supplier,
    ipAddress,
    plan: ({ subs }) => {
      const sub = supplierSub(subs, supplier.id);
      notPaidYet(sub);
      if (sub.status === "SHIPPED" || sub.status === "DELIVERED") {
        throw new ConflictError("You have already shipped your items on this order");
      }
      if (sub.status !== "PAID" && sub.status !== "PROCESSING") {
        throw new InvalidTransitionError(`Order is ${sub.status.toLowerCase()} and can't be shipped`);
      }
      subOrderId = sub.id;
      const shipped = { to: "SHIPPED" as const, notes: trackingNumber ? `Tracking: ${trackingNumber}` : "Items shipped" };
      return [{ sub, steps: sub.status === "PAID" ? [{ to: "PROCESSING", notes: "Seller started fulfilment" }, shipped] : [shipped] }];
    },
    apply: async (tx) => {
      await tx.subOrder.update({ where: { id: subOrderId }, data: { trackingNumber: trackingNumber ?? null } });
      await tx.orderItem.updateMany({ where: { subOrderId }, data: { trackingNumber: trackingNumber ?? null } });
    },
  });

  await createAuditLog({
    userId: supplier.id,
    action: "ORDER_ITEMS_SHIPPED",
    entityType: "Order",
    entityId: orderId,
    metadata: {
      orderNumber: order.orderNumber,
      subOrderNumber: changes[0]!.number,
      items: order.items.filter((i) => i.subOrderId === subOrderId).length,
      ...(trackingNumber ? { trackingNumber } : {}),
    },
    ipAddress,
  });

  return getOrderForSupplier(supplier.id, orderId);
};

/**
 * The seller can't fulfil their part (out of stock, damaged…). Their part is
 * cancelled and refunded; the buyer's other stores carry on.
 */
export const cancelSupplierItems = async (
  supplier: Actor,
  orderId: string,
  reason: string,
  ipAddress: string | null,
): Promise<OrderView> => {
  await refundThenChange({
    orderId,
    actor: supplier,
    ipAddress,
    plan: ({ subs }) => {
      const sub = supplierSub(subs, supplier.id);
      notPaidYet(sub);
      if (!CANCELLABLE_STATUSES.includes(sub.status)) {
        throw new InvalidTransitionError(`Your part of this order is ${sub.status.toLowerCase()} and can't be cancelled`);
      }
      return [{ sub, steps: [{ to: "CANCELLED", notes: `Cancelled by the seller: ${reason}` }] }];
    },
  });
  return getOrderForSupplier(supplier.id, orderId);
};

// ──────────────────────────────────────────────────────────────────────────
// Admin actions
// ──────────────────────────────────────────────────────────────────────────

export const listAllOrders = async (
  query: OrderListQuery & { search?: string },
): Promise<Paginated<OrderSummary>> => {
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { orderNumber: { contains: query.search, mode: "insensitive" } },
            { subOrders: { some: { number: { contains: query.search, mode: "insensitive" } } } },
            { buyer: { email: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: {
        buyer: { select: { id: true, name: true, email: true } },
        items: { select: { quantity: true } },
        _count: { select: { subOrders: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);
  return {
    data: rows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      totalAmount: o.totalAmount.toFixed(2),
      itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
      storeCount: o._count.subOrders,
      createdAt: o.createdAt.toISOString(),
      buyer: o.buyer,
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const getOrderForAdmin = async (orderId: string): Promise<OrderView> =>
  toOrderView(await loadOrderView(orderId), { includeBuyer: true, includeCommission: true });

const assertAdminStatus = (to: OrderStatus) => {
  // Money only moves through the payment endpoint, never by an admin flipping a flag.
  if (to === "PAID" || to === "PENDING") {
    throw new ForbiddenError("Payment status can only change through the payment flow");
  }
};

/**
 * Admin override for the whole order: every store's open part makes the move,
 * or none does (stores at different stages are changed one by one).
 * Cancelling or refunding sends the money back first.
 */
export const adminChangeStatus = async (
  admin: Actor,
  orderId: string,
  to: OrderStatus,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  assertAdminStatus(to);
  const options: ChangeOptions = {
    orderId,
    actor: admin,
    ipAddress,
    plan: ({ order, subs }) => {
      const open = subs.filter((s) => !isClosed(s.status));
      const stuck = open.filter((s) => !canTransition(s.status, to));
      if (open.length === 0 || stuck.length > 0) {
        throw new InvalidTransitionError(
          new Set(open.map((s) => s.status)).size > 1
            ? `Not every store can move to ${to}; change the stores one by one`
            : `Cannot move order from ${order.status} to ${to}`,
        );
      }
      return open.map((sub) => ({ sub, steps: [{ to, notes: notes ?? `Set to ${to} by admin` }] }));
    },
  };
  const { order } = isClosed(to) ? await refundThenChange(options) : await changeOrder(options);
  return toOrderView(order, { includeBuyer: true, includeCommission: true });
};

export const refundOrder = async (
  admin: Actor,
  orderId: string,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> =>
  adminChangeStatus(admin, orderId, "REFUNDED", notes ?? "Refunded by admin; stock restored", ipAddress);

/** Admin override for one store's part. */
export const adminChangeSubOrderStatus = async (
  admin: Actor,
  orderId: string,
  subOrderId: string,
  to: OrderStatus,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  assertAdminStatus(to);
  const options: ChangeOptions = {
    orderId,
    actor: admin,
    ipAddress,
    plan: ({ subs }) => [{ sub: findSub(subs, subOrderId), steps: [{ to, notes: notes ?? `Set to ${to} by admin` }] }],
  };
  const { order } = isClosed(to) ? await refundThenChange(options) : await changeOrder(options);
  return toOrderView(order, { includeBuyer: true, includeCommission: true });
};

// ──────────────────────────────────────────────────────────────────────────
// Expiry (background job)
// ──────────────────────────────────────────────────────────────────────────

const expireOrder = (orderId: string) =>
  changeOrder({
    orderId,
    actor: null,
    wholeOrder: true,
    // Re-checked under the row lock: a payment that landed a moment ago wins.
    plan: ({ order, subs }) => {
      if (order.status !== "PENDING" || !isExpired(order.createdAt)) {
        throw new InvalidTransitionError("Order is no longer expirable");
      }
      return allOpen(subs, [
        { to: "CANCELLED", notes: `Expired: not paid within ${env.ORDER_EXPIRY_HOURS}h. Stock released.` },
      ]);
    },
  });

/** Cancels PENDING orders older than ORDER_EXPIRY_HOURS and restores stock. */
export const expirePendingOrders = async (): Promise<number> => {
  const cutoff = new Date(Date.now() - expiryMs());
  const stale = await prisma.order.findMany({
    where: { status: "PENDING", createdAt: { lt: cutoff } },
    select: { id: true },
    take: 100,
  });
  let expired = 0;
  for (const { id } of stale) {
    try {
      // eslint-disable-next-line no-await-in-loop -- each order in its own short transaction
      await expireOrder(id);
      expired += 1;
    } catch (err) {
      if (!(err instanceof InvalidTransitionError)) {
        logger.error("Failed to expire order", {
          orderId: id,
          err: err instanceof Error ? err.message : err,
        });
      }
    }
  }
  return expired;
};
