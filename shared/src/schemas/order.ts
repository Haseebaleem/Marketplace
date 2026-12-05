import { z } from "zod";
import { optionalField, orderStatusSchema, type OrderStatus } from "./common.js";

export const addressSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().min(5, "Phone is required").max(30),
  line1: z.string().trim().min(3, "Address line 1 is required").max(200),
  line2: optionalField(z.string().trim().max(200)),
  city: z.string().trim().min(2, "City is required").max(100),
  state: optionalField(z.string().trim().max(100)),
  postalCode: z.string().trim().min(2, "Postal code is required").max(20),
  country: z.string().trim().min(2, "Country is required").max(100),
});
export type Address = z.infer<typeof addressSchema>;

export const checkoutSchema = z.object({
  shippingAddress: addressSchema,
  /** When true, the address is stored on the buyer profile for next time. */
  saveAddress: z.boolean().optional().default(false),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

/**
 * Mock payment. Any 16-digit number succeeds except the documented decline
 * number, which lets the UI and tests exercise the failure path.
 */
export const MOCK_DECLINE_CARD = "4000000000000002";

export const mockPaymentSchema = z.object({
  cardNumber: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{16}$/, "Card number must be 16 digits")),
  expiry: z
    .string()
    .trim()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiry must be MM/YY"),
  cvc: z.string().trim().regex(/^\d{3,4}$/, "CVC must be 3 or 4 digits"),
});
export type MockPaymentInput = z.infer<typeof mockPaymentSchema>;

export const orderNotesSchema = z.object({
  notes: optionalField(z.string().trim().max(500)),
});

/** A seller cancelling their part must say why: the buyer sees it. */
export const subOrderCancelSchema = z.object({
  reason: z.string().trim().min(3, "Tell the buyer why").max(500),
});
export type SubOrderCancelInput = z.infer<typeof subOrderCancelSchema>;

export const shipItemsSchema = z.object({
  trackingNumber: optionalField(z.string().trim().max(100)),
});
export type ShipItemsInput = z.infer<typeof shipItemsSchema>;

export const orderListQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

/**
 * Order state machine. The single source of truth for which transitions are
 * legal — the backend enforces it, the frontend uses it to decide which
 * action buttons to render.
 *
 *   PENDING ──pay──▶ PAID ──▶ PROCESSING ──▶ SHIPPED ──▶ DELIVERED
 *      │              │            │             │            │
 *      └─▶ CANCELLED ◀┴────────────┘             └──▶ REFUNDED ◀┘
 *                     (PAID/PROCESSING may also be REFUNDED)
 */
export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export const canTransition = (from: OrderStatus, to: OrderStatus): boolean =>
  ORDER_TRANSITIONS[from].includes(to);

export const isTerminalStatus = (status: OrderStatus): boolean =>
  ORDER_TRANSITIONS[status].length === 0;

/**
 * Sub-orders: every order is split by store. Each store's part moves through
 * ORDER_TRANSITIONS on its own; the order's status is derived from them.
 */
const PROGRESS: Partial<Record<OrderStatus, number>> = {
  PENDING: 0,
  PAID: 1,
  PROCESSING: 2,
  SHIPPED: 3,
  DELIVERED: 4,
};

/**
 * The order's status from its stores' statuses. Cancelled and refunded parts
 * are left out; the order is where its slowest store is, and PROCESSING
 * while some stores have moved on and others haven't started.
 */
export const deriveOrderStatus = (statuses: readonly OrderStatus[]): OrderStatus => {
  const active = statuses.filter((s) => s !== "CANCELLED" && s !== "REFUNDED");
  if (active.length === 0) return statuses.includes("REFUNDED") ? "REFUNDED" : "CANCELLED";
  const ranks = active.map((s) => PROGRESS[s]!);
  const slowest = Math.min(...ranks);
  if (slowest === PROGRESS.PAID && Math.max(...ranks) > slowest) return "PROCESSING";
  return active[ranks.indexOf(slowest)]!;
};

/** A store's part can be cancelled (and refunded if paid) until it ships. */
export const CANCELLABLE_STATUSES: readonly OrderStatus[] = ["PENDING", "PAID", "PROCESSING"];

/** Statuses whose items count towards revenue. */
export const REVENUE_STATUSES: readonly OrderStatus[] = [
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
];

export const adminStatusChangeSchema = z.object({
  status: orderStatusSchema,
  notes: optionalField(z.string().trim().max(500)),
});
export type AdminStatusChangeInput = z.infer<typeof adminStatusChangeSchema>;
