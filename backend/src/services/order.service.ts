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
  SupplierOrderSummary,
} from "@marketplace/shared";
import {
  MOCK_DECLINE_CARD,
  canTransition,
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

type Tx = Prisma.TransactionClient;

export interface Actor {
  id: string;
  role: Role;
}

const TX_OPTIONS = { timeout: 15_000, maxWait: 10_000 } as const;

const expiryMs = () => env.ORDER_EXPIRY_HOURS * 60 * 60 * 1000;

// ──────────────────────────────────────────────────────────────────────────
// Serialisation
// ──────────────────────────────────────────────────────────────────────────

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
  statusHistory: {
    orderBy: { createdAt: "asc" },
    include: { changedBy: { select: { id: true, name: true, role: true } } },
  },
  payments: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.OrderInclude;

type OrderWithView = Prisma.OrderGetPayload<{ include: typeof orderViewInclude }>;

const storeNamesFor = async (supplierIds: string[]) => {
  const profiles = await prisma.supplierProfile.findMany({
    where: { userId: { in: [...new Set(supplierIds)] } },
    select: { userId: true, storeName: true },
  });
  return new Map(profiles.map((p) => [p.userId, p.storeName]));
};

const toOrderView = async (
  order: OrderWithView,
  options: { onlySupplierId?: string; includeBuyer: boolean },
): Promise<OrderView> => {
  const items = options.onlySupplierId
    ? order.items.filter((i) => i.supplierId === options.onlySupplierId)
    : order.items;
  const stores = await storeNamesFor(items.map((i) => i.supplierId));

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalAmount: order.totalAmount.toFixed(2),
    shippingAddress: order.shippingAddress as unknown as Address,
    paidAt: order.paidAt?.toISOString() ?? null,
    paymentRef: order.paymentRef,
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
      storeName: stores.get(i.supplierId) ?? null,
      productName: i.productName,
      productPrice: i.productPrice.toFixed(2),
      quantity: i.quantity,
      lineTotal: fromCents(toCents(i.productPrice.toFixed(2)) * i.quantity),
      imageUrl: i.product?.images[0]?.url ?? null,
      shippedAt: i.shippedAt?.toISOString() ?? null,
      trackingNumber: i.trackingNumber,
    })),
    statusHistory: order.statusHistory.map((h) => ({
      id: h.id,
      status: h.status,
      notes: h.notes,
      createdAt: h.createdAt.toISOString(),
      changedBy: h.changedBy,
    })),
    buyer: options.includeBuyer ? { id: order.buyer.id, name: order.buyer.name, email: order.buyer.email } : null,
    currency: order.currency,
    vatAmount: vatPortion(order.totalAmount.toFixed(2)),
    payments: options.onlySupplierId ? [] : order.payments.map(toPaymentView),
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

/**
 * Turns the buyer's cart into a PENDING order, atomically.
 *
 * Inside one transaction:
 *   1. Lock every product row in the cart with SELECT … FOR UPDATE. Rows are
 *      locked in id order so two concurrent checkouts that share products
 *      always acquire locks in the same order and cannot deadlock.
 *   2. Re-validate availability and stock against the locked rows — the
 *      cart was validated when items were added, but stock may have moved
 *      since then.
 *   3. Decrement stock, snapshot name + price into OrderItem, write the
 *      first status-history row, and clear the cart.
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

        let totalCents = 0;
        for (const line of cart) {
          const p = byId.get(line.productId)!;
          totalCents += toCents(p.price.toFixed(2)) * line.quantity;
          // eslint-disable-next-line no-await-in-loop -- sequential inside the tx, rows already locked
          await tx.product.update({
            where: { id: p.id },
            data: { stock: { decrement: line.quantity } },
          });
        }

        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            buyerId,
            status: "PENDING",
            totalAmount: fromCents(totalCents),
            shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
            items: {
              create: cart.map((line) => {
                const p = byId.get(line.productId)!;
                return {
                  productId: p.id,
                  supplierId: p.supplierId,
                  productName: p.name,
                  productPrice: p.price,
                  quantity: line.quantity,
                };
              }),
            },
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
      const collision = isUniqueViolationOn(err, "orderNumber");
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

/** Locks the order row for the rest of the transaction and returns its status. */
const lockOrder = async (tx: Tx, orderId: string) => {
  const rows = await tx.$queryRaw<Array<{ id: string; status: OrderStatus; buyerId: string; createdAt: Date }>>`
    SELECT "id", "status", "buyerId", "createdAt" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE
  `;
  const row = rows[0];
  if (!row) throw new NotFoundError("Order not found");
  return row;
};

/** Puts the order's units back on the shelf (cancel / refund). */
const restoreStock = async (tx: Tx, orderId: string) => {
  const items = await tx.orderItem.findMany({
    where: { orderId },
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

interface TransitionOptions {
  orderId: string;
  actor: Actor | null;
  /** One or more consecutive transitions applied under a single lock. */
  steps: TransitionStep[];
  /** Assert extra preconditions on the locked row (ownership etc). */
  guard?: (locked: { status: OrderStatus; buyerId: string; createdAt: Date }) => void;
  /** Extra writes in the same transaction (e.g. payment ref, shippedAt). */
  apply?: (tx: Tx) => Promise<void>;
  ipAddress?: string | null;
}

/**
 * The generic path for changing Order.status (supplier shipping has its own,
 * because it decides its steps under the lock). Locks the row, validates
 * every step against ORDER_TRANSITIONS, records history, and restores stock
 * when an order is cancelled or refunded.
 */
export const transitionOrder = async ({
  orderId,
  actor,
  steps,
  guard,
  apply,
  ipAddress = null,
}: TransitionOptions) => {
  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, orderId);
    guard?.(locked);

    let current: OrderStatus = locked.status;
    for (const step of steps) {
      if (!canTransition(current, step.to)) {
        throw new InvalidTransitionError(
          `Cannot move order from ${current} to ${step.to}`,
        );
      }
      current = step.to;
    }

    if (apply) await apply(tx);

    const final = steps[steps.length - 1]!.to;
    if (final === "CANCELLED" || final === "REFUNDED") {
      await restoreStock(tx, orderId);
    }

    await tx.order.update({ where: { id: orderId }, data: { status: final } });
    for (const step of steps) {
      // eslint-disable-next-line no-await-in-loop -- preserve history order
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: step.to,
          changedById: actor?.id ?? null,
          notes: step.notes ?? null,
        },
      });
    }
    return { from: locked.status, to: final };
  }, TX_OPTIONS);

  const order = await loadOrderView(orderId);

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

  const finalStep = steps[steps.length - 1]!;
  await enqueueEmail({
    to: order.buyer.email,
    ...orderStatusEmail({
      buyerName: order.buyer.name,
      locale: order.buyer.locale,
      orderId: order.id,
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount.toFixed(2),
      status: finalStep.to,
      notes: finalStep.notes ?? null,
    }),
  });

  return order;
};

const assertBuyerOwns =
  (buyerId: string) =>
  (locked: { buyerId: string }) => {
    // 404 rather than 403 so order ids can't be probed.
    if (locked.buyerId !== buyerId) throw new NotFoundError("Order not found");
  };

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
  const updated = await transitionOrder({
    orderId,
    actor: buyer,
    ipAddress,
    steps: [{ to: "PAID", notes: `Paid with card ending ${payment.cardNumber.slice(-4)}` }],
    guard: (locked) => {
      assertBuyerOwns(buyer.id)(locked);
      if (isExpired(locked.createdAt)) {
        throw new InvalidTransitionError("This order expired before payment");
      }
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
    const updated = await transitionOrder({
      orderId: payment.orderId,
      actor: null,
      ipAddress,
      steps: [{ to: "PAID", notes: `Paid online${method ? ` (${method})` : ""}` }],
      // The money is taken: a pending order accepts it even past its expiry time.
      guard: (locked) => {
        if (locked.status !== "PENDING") throw new InvalidTransitionError("Order is no longer payable");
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

const notifySuppliersOfPaidOrder = async (order: OrderWithView) => {
  const supplierIds = [...new Set(order.items.map((i) => i.supplierId))];
  const suppliers = await prisma.user.findMany({
    where: { id: { in: supplierIds } },
    select: { id: true, name: true, email: true, locale: true },
  });
  for (const s of suppliers) {
    // eslint-disable-next-line no-await-in-loop -- small fan-out
    await enqueueEmail({
      to: s.email,
      ...supplierNewOrderEmail({
        supplierName: s.name,
        locale: s.locale,
        orderId: order.id,
        orderNumber: order.orderNumber,
        items: order.items
          .filter((i) => i.supplierId === s.id)
          .map((i) => ({ name: i.productName, quantity: i.quantity })),
      }),
    });
  }
};

/** Buyers may cancel before any seller has started fulfilment. */
export const cancelOrderByBuyer = async (
  buyer: Actor,
  orderId: string,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  const current = await prisma.order.findUnique({ where: { id: orderId }, select: { buyerId: true, status: true } });
  if (!current || current.buyerId !== buyer.id) throw new NotFoundError("Order not found");
  if (current.status === "PAID") await refundOrderPayment(orderId, buyer, ipAddress);
  const updated = await transitionOrder({
    orderId,
    actor: buyer,
    ipAddress,
    steps: [{ to: "CANCELLED", notes: notes ?? "Cancelled by buyer" }],
    guard: (locked) => {
      assertBuyerOwns(buyer.id)(locked);
      if (locked.status !== "PENDING" && locked.status !== "PAID") {
        throw new InvalidTransitionError(
          "Orders can only be cancelled before the seller starts processing them",
        );
      }
    },
  });
  return toOrderView(updated, { includeBuyer: true });
};

export const confirmDelivery = async (
  buyer: Actor,
  orderId: string,
  ipAddress: string | null,
): Promise<OrderView> => {
  const updated = await transitionOrder({
    orderId,
    actor: buyer,
    ipAddress,
    steps: [{ to: "DELIVERED", notes: "Delivery confirmed by buyer" }],
    guard: assertBuyerOwns(buyer.id),
  });
  return toOrderView(updated, { includeBuyer: true });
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
      include: { items: { select: { quantity: true } } },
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

export const listSupplierOrders = async (
  supplierId: string,
  query: OrderListQuery,
): Promise<Paginated<SupplierOrderSummary>> => {
  const where: Prisma.OrderWhereInput = {
    items: { some: { supplierId } },
    ...(query.status ? { status: query.status } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: {
        buyer: { select: { id: true, name: true, email: true } },
        items: {
          where: { supplierId },
          select: { quantity: true, productPrice: true, shippedAt: true },
        },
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
      createdAt: o.createdAt.toISOString(),
      buyer: { id: o.buyer.id, name: o.buyer.name, email: "" },
      supplierSubtotal: fromCents(
        o.items.reduce((n, i) => n + toCents(i.productPrice.toFixed(2)) * i.quantity, 0),
      ),
      allShipped: o.items.every((i) => i.shippedAt !== null),
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const getOrderForSupplier = async (
  supplierId: string,
  orderId: string,
): Promise<OrderView> => {
  const order = await loadOrderView(orderId);
  if (!order.items.some((i) => i.supplierId === supplierId)) {
    throw new NotFoundError("Order not found");
  }
  const view = await toOrderView(order, {
    onlySupplierId: supplierId,
    includeBuyer: false,
  });
  // Suppliers see their own subtotal, not what the buyer spent elsewhere.
  view.totalAmount = fromCents(
    view.items.reduce((n, i) => n + toCents(i.lineTotal), 0),
  );
  return view;
};

/**
 * Multi-vendor fulfilment: each supplier ships their own lines. The first
 * shipment moves a PAID order to PROCESSING; once every line on the order is
 * shipped, the order moves to SHIPPED.
 */
export const shipSupplierItems = async (
  supplier: Actor,
  orderId: string,
  trackingNumber: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  // Decide the steps under the same lock that applies them, so two suppliers
  // shipping at the same moment can't both conclude "I'm not the last one".
  const outcome = await prisma.$transaction(async (tx) => {
    const locked = await lockOrder(tx, orderId);
    const items = await tx.orderItem.findMany({
      where: { orderId },
      select: { id: true, supplierId: true, shippedAt: true },
    });
    const mine = items.filter((i) => i.supplierId === supplier.id);
    if (mine.length === 0) throw new NotFoundError("Order not found");
    if (locked.status !== "PAID" && locked.status !== "PROCESSING") {
      throw new InvalidTransitionError(
        locked.status === "PENDING"
          ? "This order hasn't been paid yet"
          : `Order is ${locked.status.toLowerCase()} and can't be shipped`,
      );
    }
    const unshipped = mine.filter((i) => i.shippedAt === null);
    if (unshipped.length === 0) {
      throw new ConflictError("You have already shipped your items on this order");
    }

    await tx.orderItem.updateMany({
      where: { id: { in: unshipped.map((i) => i.id) } },
      data: { shippedAt: new Date(), trackingNumber: trackingNumber ?? null },
    });

    const othersPending = items.some(
      (i) => i.supplierId !== supplier.id && i.shippedAt === null,
    );
    const steps: TransitionStep[] = [];
    if (locked.status === "PAID") {
      steps.push({ to: "PROCESSING", notes: "Seller started fulfilment" });
    }
    if (!othersPending) {
      steps.push({
        to: "SHIPPED",
        notes: trackingNumber ? `Tracking: ${trackingNumber}` : "All items shipped",
      });
    }

    let current: OrderStatus = locked.status;
    for (const step of steps) {
      if (!canTransition(current, step.to)) {
        throw new InvalidTransitionError(`Cannot move order from ${current} to ${step.to}`);
      }
      current = step.to;
      // eslint-disable-next-line no-await-in-loop -- preserve history order
      await tx.orderStatusHistory.create({
        data: { orderId, status: step.to, changedById: supplier.id, notes: step.notes ?? null },
      });
    }
    if (current !== locked.status) {
      await tx.order.update({ where: { id: orderId }, data: { status: current } });
    }
    return { from: locked.status, steps, shippedCount: unshipped.length };
  }, TX_OPTIONS);

  const order = await loadOrderView(orderId);

  await createAuditLog({
    userId: supplier.id,
    action: "ORDER_ITEMS_SHIPPED",
    entityType: "Order",
    entityId: orderId,
    metadata: {
      orderNumber: order.orderNumber,
      items: outcome.shippedCount,
      ...(trackingNumber ? { trackingNumber } : {}),
    },
    ipAddress,
  });
  for (const step of outcome.steps) {
    // eslint-disable-next-line no-await-in-loop -- audit order matters
    await createAuditLog({
      userId: supplier.id,
      action: AUDIT_ACTION_FOR[step.to],
      entityType: "Order",
      entityId: orderId,
      metadata: { orderNumber: order.orderNumber, from: outcome.from, to: step.to },
      ipAddress,
    });
  }
  const last = outcome.steps[outcome.steps.length - 1];
  if (last) {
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
  }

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
      createdAt: o.createdAt.toISOString(),
      buyer: o.buyer,
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const getOrderForAdmin = async (orderId: string): Promise<OrderView> =>
  toOrderView(await loadOrderView(orderId), { includeBuyer: true });

/**
 * Admin override. PAID is excluded: money only moves through the payment
 * endpoint, never by an admin flipping a flag.
 */
export const adminChangeStatus = async (
  admin: Actor,
  orderId: string,
  to: OrderStatus,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  if (to === "PAID" || to === "PENDING") {
    throw new ForbiddenError("Payment status can only change through the payment flow");
  }
  if (to === "CANCELLED" || to === "REFUNDED") await refundBeforeClosing(admin, orderId, to, ipAddress);
  const updated = await transitionOrder({
    orderId,
    actor: admin,
    ipAddress,
    steps: [{ to, notes: notes ?? `Set to ${to} by admin` }],
    apply:
      to === "SHIPPED"
        ? async (tx) => {
            await tx.orderItem.updateMany({
              where: { orderId, shippedAt: null },
              data: { shippedAt: new Date() },
            });
          }
        : undefined,
  });
  return toOrderView(updated, { includeBuyer: true });
};

/** Checks the move is allowed, then returns the buyer's money first. */
const refundBeforeClosing = async (actor: Actor, orderId: string, to: OrderStatus, ipAddress: string | null) => {
  const current = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
  if (!current) throw new NotFoundError("Order not found");
  if (!canTransition(current.status, to)) {
    throw new InvalidTransitionError(`Cannot move order from ${current.status} to ${to}`);
  }
  if (current.status !== "PENDING") await refundOrderPayment(orderId, actor, ipAddress);
};

export const refundOrder = async (
  admin: Actor,
  orderId: string,
  notes: string | undefined,
  ipAddress: string | null,
): Promise<OrderView> => {
  await refundBeforeClosing(admin, orderId, "REFUNDED", ipAddress);
  const updated = await transitionOrder({
    orderId,
    actor: admin,
    ipAddress,
    steps: [{ to: "REFUNDED", notes: notes ?? "Refunded by admin; stock restored" }],
  });
  return toOrderView(updated, { includeBuyer: true });
};

// ──────────────────────────────────────────────────────────────────────────
// Expiry (background job)
// ──────────────────────────────────────────────────────────────────────────

const expireOrder = (orderId: string) =>
  transitionOrder({
    orderId,
    actor: null,
    steps: [
      {
        to: "CANCELLED",
        notes: `Expired: not paid within ${env.ORDER_EXPIRY_HOURS}h. Stock released.`,
      },
    ],
    // Re-checked under the row lock: a payment that landed a moment ago wins.
    guard: (locked) => {
      if (locked.status !== "PENDING" || !isExpired(locked.createdAt)) {
        throw new InvalidTransitionError("Order is no longer expirable");
      }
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
