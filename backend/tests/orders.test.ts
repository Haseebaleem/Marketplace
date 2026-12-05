import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ORDER_TRANSITIONS, canTransition, orderStatusSchema } from "@marketplace/shared";
import {
  CARD,
  DECLINE_CARD,
  api,
  createProduct,
  createUser,
  placeOrder,
  prisma,
  productStock,
  resetDb,
  type TestUser,
} from "./helpers.js";
import { expirePendingOrders } from "../src/services/order.service.js";

let categories: Awaited<ReturnType<typeof resetDb>>;
let buyer: TestUser;
let supplierA: TestUser;
let supplierB: TestUser;

beforeEach(async () => {
  categories = await resetDb();
  buyer = await createUser("BUYER");
  supplierA = await createUser("SUPPLIER");
  supplierB = await createUser("SUPPLIER");
});

afterAll(async () => {
  await prisma.$disconnect();
});

const pay = (orderId: string, card = CARD, who = buyer) =>
  api().post(`/api/v1/orders/${orderId}/pay`).set(who.auth).send(card);

const ship = (orderId: string, who: TestUser, trackingNumber?: string) =>
  api().post(`/api/v1/supplier/orders/${orderId}/ship`).set(who.auth).send({ trackingNumber });

const twoVendorOrder = async () => {
  const a = await createProduct(supplierA.id, categories.books.id, { price: 10, stock: 5 });
  const b = await createProduct(supplierB.id, categories.books.id, { price: 20, stock: 5 });
  const order = await placeOrder(buyer, [
    { productId: a.id, quantity: 1 },
    { productId: b.id, quantity: 2 },
  ]);
  return { a, b, order };
};

describe("state machine", () => {
  it("allows exactly the documented transitions", () => {
    expect(canTransition("PENDING", "PAID")).toBe(true);
    expect(canTransition("PENDING", "SHIPPED")).toBe(false);
    expect(canTransition("PAID", "PROCESSING")).toBe(true);
    expect(canTransition("SHIPPED", "CANCELLED")).toBe(false);
    expect(canTransition("DELIVERED", "REFUNDED")).toBe(true);
    for (const terminal of ["CANCELLED", "REFUNDED"] as const) {
      for (const s of orderStatusSchema.options) expect(canTransition(terminal, s)).toBe(false);
    }
    // No status may transition to itself or back to PENDING.
    for (const [from, tos] of Object.entries(ORDER_TRANSITIONS)) {
      expect(tos).not.toContain(from);
      expect(tos).not.toContain("PENDING");
    }
  });
});

describe("payment", () => {
  it("marks the order PAID and notifies each supplier", async () => {
    const { order } = await twoVendorOrder();
    const res = await pay(order.id);
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe("PAID");
    expect(res.body.order.paymentRef).toMatch(/^mock_/);
    expect(res.body.order.expiresAt).toBeNull();
    const supplierEmails = await prisma.emailQueue.count({
      where: { to: { in: [supplierA.email, supplierB.email] } },
    });
    expect(supplierEmails).toBe(2);
  });

  it("declines the documented test card without changing the order", async () => {
    const { order } = await twoVendorOrder();
    const res = await pay(order.id, DECLINE_CARD);
    expect(res.status).toBe(402);
    expect(res.body.code).toBe("PAYMENT_DECLINED");
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
    expect(await prisma.auditLog.count({ where: { action: "PAYMENT_FAILED" } })).toBe(1);
  });

  it("can't be paid twice, even concurrently", async () => {
    const { order } = await twoVendorOrder();
    const [r1, r2] = await Promise.all([pay(order.id), pay(order.id)]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect(await prisma.orderStatusHistory.count({ where: { orderId: order.id, status: "PAID" } })).toBe(1);
  });

  it("hides other buyers' orders", async () => {
    const { order } = await twoVendorOrder();
    const stranger = await createUser("BUYER");
    expect((await api().get(`/api/v1/orders/${order.id}`).set(stranger.auth)).status).toBe(404);
    expect((await pay(order.id, CARD, stranger)).status).toBe(404);
  });

  it("validates card details", async () => {
    const { order } = await twoVendorOrder();
    expect((await pay(order.id, { ...CARD, cardNumber: "123" })).status).toBe(400);
    expect((await pay(order.id, { ...CARD, expiry: "13/30" })).status).toBe(400);
  });
});

describe("cancellation", () => {
  it("restores stock when a buyer cancels a pending order", async () => {
    const { a, b, order } = await twoVendorOrder();
    expect(await productStock(a.id)).toBe(4);
    const res = await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    expect(res.body.order.status).toBe("CANCELLED");
    expect(await productStock(a.id)).toBe(5);
    expect(await productStock(b.id)).toBe(5);
  });

  it("allows cancelling a paid order but not once a seller started", async () => {
    const { order } = await twoVendorOrder();
    await pay(order.id).expect(200);
    await ship(order.id, supplierA).expect(200);
    const res = await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("INVALID_TRANSITION");
  });
});

describe("multi-vendor fulfilment", () => {
  it("moves PAID → PROCESSING → SHIPPED as each store ships its own part", async () => {
    const { order } = await twoVendorOrder();
    expect((await ship(order.id, supplierA)).status).toBe(409); // not paid yet
    await pay(order.id).expect(200);

    const first = await ship(order.id, supplierA, "TRK-A");
    expect(first.status).toBe(200);
    // Supplier A sees their own part as the order: its number, status, line and subtotal.
    expect(first.body.order.orderNumber).toBe(`${order.orderNumber}-1`);
    expect(first.body.order.status).toBe("SHIPPED");
    expect(first.body.order.items).toHaveLength(1);
    expect(first.body.order.totalAmount).toBe("10.00");
    expect(first.body.order.items[0].trackingNumber).toBe("TRK-A");
    expect(first.body.order.subOrders).toHaveLength(1);
    expect(first.body.order.subOrders[0]).toMatchObject({ status: "SHIPPED", trackingNumber: "TRK-A" });
    expect(first.body.order.buyer).toBeNull();
    expect(first.body.order.payments).toEqual([]);

    // The buyer's order waits for the slower store.
    const mid = await api().get(`/api/v1/orders/${order.id}`).set(buyer.auth);
    expect(mid.body.order.status).toBe("PROCESSING");
    expect(mid.body.order.subOrders.map((s: { status: string }) => s.status)).toEqual(["SHIPPED", "PAID"]);

    expect((await ship(order.id, supplierA)).status).toBe(409); // already shipped

    const second = await ship(order.id, supplierB);
    expect(second.body.order.status).toBe("SHIPPED");
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("SHIPPED");

    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: "asc" },
      include: { subOrder: { select: { number: true } } },
    });
    expect(history.map((h) => [h.status, h.subOrder?.number ?? null])).toEqual([
      ["PENDING", null],
      ["PAID", null],
      ["PROCESSING", `${order.orderNumber}-1`],
      ["SHIPPED", `${order.orderNumber}-1`],
      ["PROCESSING", `${order.orderNumber}-2`],
      ["SHIPPED", `${order.orderNumber}-2`],
    ]);

    const delivered = await api().post(`/api/v1/orders/${order.id}/confirm-delivery`).set(buyer.auth);
    expect(delivered.body.order.status).toBe("DELIVERED");
    expect(delivered.body.order.subOrders.every((s: { status: string }) => s.status === "DELIVERED")).toBe(true);
  });

  it("lets suppliers list only orders that contain their products", async () => {
    await twoVendorOrder();
    const outsider = await createUser("SUPPLIER");
    const mine = await api().get("/api/v1/supplier/orders").set(supplierA.auth);
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0]).toMatchObject({
      supplierSubtotal: "10.00",
      commissionAmount: "1.00",
      payoutAmount: "9.00",
      status: "PENDING",
      allShipped: false,
    });
    expect(mine.body.data[0].orderNumber).toMatch(/-1$/);
    const none = await api().get("/api/v1/supplier/orders").set(outsider.auth);
    expect(none.body.data).toHaveLength(0);
    const id = mine.body.data[0].id;
    expect((await api().get(`/api/v1/supplier/orders/${id}`).set(outsider.auth)).status).toBe(404);
  });

  it("lists the buyer's own orders with status filter", async () => {
    const { order } = await twoVendorOrder();
    await pay(order.id);
    const p = await createProduct(supplierA.id, categories.books.id);
    await placeOrder(buyer, [{ productId: p.id, quantity: 1 }]);
    const all = await api().get("/api/v1/orders").set(buyer.auth);
    expect(all.body.data).toHaveLength(2);
    const paid = await api().get("/api/v1/orders?status=PAID").set(buyer.auth);
    expect(paid.body.data.map((o: { id: string }) => o.id)).toEqual([order.id]);
  });
});

describe("expiry", () => {
  it("cancels unpaid orders older than the expiry window and restores stock", async () => {
    const { a, order } = await twoVendorOrder();
    const fresh = await placeOrder(buyer, [{ productId: a.id, quantity: 1 }]);
    await prisma.order.update({
      where: { id: order.id },
      data: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) },
    });

    expect(await expirePendingOrders()).toBe(1);
    const expired = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { statusHistory: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    expect(expired.status).toBe("CANCELLED");
    expect(expired.statusHistory[0]?.changedById).toBeNull();
    expect(expired.statusHistory[0]?.notes).toMatch(/Expired/);
    expect(await productStock(a.id)).toBe(4); // 1 still held by `fresh`
    expect((await prisma.order.findUniqueOrThrow({ where: { id: fresh.id } })).status).toBe("PENDING");
  });

  it("refuses payment on an expired order", async () => {
    const { order } = await twoVendorOrder();
    await prisma.order.update({
      where: { id: order.id },
      data: { createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    });
    const res = await pay(order.id);
    expect(res.status).toBe(409);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("CANCELLED");
  });
});
