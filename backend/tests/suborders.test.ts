import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { deriveOrderStatus } from "@marketplace/shared";
import {
  CARD,
  api,
  createProduct,
  createUser,
  placeOrder,
  prisma,
  productStock,
  resetDb,
  type TestUser,
} from "./helpers.js";

let categories: Awaited<ReturnType<typeof resetDb>>;
let buyer: TestUser;
let storeA: TestUser;
let storeB: TestUser;
let storeC: TestUser;
let admin: TestUser;

beforeEach(async () => {
  categories = await resetDb();
  buyer = await createUser("BUYER");
  storeA = await createUser("SUPPLIER");
  storeB = await createUser("SUPPLIER");
  storeC = await createUser("SUPPLIER");
  admin = await createUser("ADMIN");
});

afterAll(async () => {
  await prisma.$disconnect();
});

const pay = (orderId: string) => api().post(`/api/v1/orders/${orderId}/pay`).set(buyer.auth).send(CARD);
const ship = (orderId: string, who: TestUser, trackingNumber?: string) =>
  api().post(`/api/v1/supplier/orders/${orderId}/ship`).set(who.auth).send({ trackingNumber });
const buyerView = async (orderId: string) => (await api().get(`/api/v1/orders/${orderId}`).set(buyer.auth)).body.order;

type Sub = { id: string; supplierId: string; status: string; subtotal: string; commission: unknown };
const subOf = (order: { subOrders: Sub[] }, who: TestUser) => order.subOrders.find((s) => s.supplierId === who.id)!;

/** One order across three stores: A 10.00, B 2 × 20.00, C 99.99. */
const threeStoreOrder = async () => {
  const a = await createProduct(storeA.id, categories.books.id, { price: 10, stock: 5 });
  const b = await createProduct(storeB.id, categories.books.id, { price: 20, stock: 5 });
  const c = await createProduct(storeC.id, categories.books.id, { price: 99.99, stock: 5 });
  const order = await placeOrder(buyer, [
    { productId: a.id, quantity: 1 },
    { productId: b.id, quantity: 2 },
    { productId: c.id, quantity: 1 },
  ]);
  return { a, b, c, order };
};

describe("deriveOrderStatus", () => {
  it("follows the slowest open store and ignores cancelled ones", () => {
    expect(deriveOrderStatus(["PENDING", "PENDING"])).toBe("PENDING");
    expect(deriveOrderStatus(["PAID", "PAID"])).toBe("PAID");
    expect(deriveOrderStatus(["SHIPPED", "PAID"])).toBe("PROCESSING");
    expect(deriveOrderStatus(["PROCESSING", "PAID"])).toBe("PROCESSING");
    expect(deriveOrderStatus(["DELIVERED", "SHIPPED"])).toBe("SHIPPED");
    expect(deriveOrderStatus(["DELIVERED", "CANCELLED"])).toBe("DELIVERED");
    expect(deriveOrderStatus(["CANCELLED", "CANCELLED"])).toBe("CANCELLED");
    expect(deriveOrderStatus(["REFUNDED", "CANCELLED"])).toBe("REFUNDED");
  });
});

describe("checkout splits the order by store", () => {
  it("creates one sub-order per store with the 10% commission locked in", async () => {
    const { order } = await threeStoreOrder();
    expect(order.totalAmount).toBe("149.99");
    expect(order.subOrders).toHaveLength(3);
    expect(order.subOrders.map((s: { number: string }) => s.number)).toEqual([
      `${order.orderNumber}-1`,
      `${order.orderNumber}-2`,
      `${order.orderNumber}-3`,
    ]);
    expect(order.subOrders.map((s: Sub) => s.subtotal)).toEqual(["10.00", "40.00", "99.99"]);
    // Buyers never see the commission.
    expect(order.subOrders.every((s: Sub) => s.commission === null)).toBe(true);

    const rows = await prisma.subOrder.findMany({ where: { orderId: order.id }, orderBy: { number: "asc" } });
    expect(rows.map((r) => [r.commissionRate.toFixed(4), r.commissionAmount.toFixed(2), r.payoutAmount.toFixed(2)])).toEqual([
      ["0.1000", "1.00", "9.00"],
      ["0.1000", "4.00", "36.00"],
      ["0.1000", "10.00", "89.99"],
    ]);
    // Every item belongs to its store's part.
    const items = await prisma.orderItem.findMany({ where: { orderId: order.id }, include: { subOrder: true } });
    expect(items.every((i) => i.subOrder.supplierId === i.supplierId)).toBe(true);

    const seller = await api().get(`/api/v1/supplier/orders/${order.id}`).set(storeB.auth);
    expect(seller.body.order.subOrders[0].commission).toEqual({ rate: "0.1000", amount: "4.00", payout: "36.00" });
    const adminView = await api().get(`/api/v1/admin/orders/${order.id}`).set(admin.auth);
    expect(adminView.body.order.subOrders).toHaveLength(3);
    expect(adminView.body.order.subOrders[2].commission.payout).toBe("89.99");
  });

  it("gives each store its own paid-order email with only its items", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    const mails = await prisma.emailQueue.findMany({ where: { to: { in: [storeA.email, storeB.email, storeC.email] } } });
    expect(mails).toHaveLength(3);
    expect(mails.find((m) => m.to === storeB.email)!.subject).toContain(`${order.orderNumber}-2`);
  });
});

describe("each store moves on its own", () => {
  it("lets the buyer confirm one store's parcel while the others are on their way", async () => {
    const { a, b, order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    await ship(order.id, storeA, "TRK-A").expect(200);

    const viewA = subOf(await buyerView(order.id), storeA);
    const res = await api().post(`/api/v1/orders/${order.id}/stores/${viewA.id}/confirm-delivery`).set(buyer.auth);
    expect(res.status).toBe(200);
    expect(subOf(res.body.order, storeA).status).toBe("DELIVERED");
    expect(res.body.order.status).toBe("PROCESSING");

    // A's product can be reviewed already; B's can't.
    const eligible = await api().get(`/api/v1/buyer/reviews/eligibility/${a.id}`).set(buyer.auth);
    expect(eligible.status).toBe(200);
    expect(eligible.body.canReview).toBe(true);
    const notYet = await api().get(`/api/v1/buyer/reviews/eligibility/${b.id}`).set(buyer.auth);
    expect(notYet.body.canReview).toBe(false);

    // A parcel that hasn't shipped can't be confirmed.
    const viewB = subOf(res.body.order, storeB);
    expect((await api().post(`/api/v1/orders/${order.id}/stores/${viewB.id}/confirm-delivery`).set(buyer.auth)).status).toBe(409);
  });

  it("lets a seller start preparing, then ship", async () => {
    const { order } = await threeStoreOrder();
    expect((await api().post(`/api/v1/supplier/orders/${order.id}/process`).set(storeA.auth)).status).toBe(409);
    await pay(order.id).expect(200);
    const started = await api().post(`/api/v1/supplier/orders/${order.id}/process`).set(storeA.auth);
    expect(started.body.order.status).toBe("PROCESSING");
    expect((await buyerView(order.id)).status).toBe("PROCESSING");
    const shipped = await ship(order.id, storeA);
    expect(shipped.body.order.status).toBe("SHIPPED");
  });
});

describe("cancelling one store's part", () => {
  it("lets a seller cancel their part with a reason: refunded, restocked, the rest carries on", async () => {
    const { a, b, c, order } = await threeStoreOrder();
    await pay(order.id).expect(200);

    const noReason = await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(storeB.auth).send({});
    expect(noReason.status).toBe(400);

    const res = await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(storeB.auth).send({ reason: "Out of stock" });
    expect(res.status).toBe(200);
    expect(res.body.order.status).toBe("CANCELLED");
    expect(await productStock(b.id)).toBe(5);
    expect(await productStock(a.id)).toBe(4);
    expect(await productStock(c.id)).toBe(4);

    const view = await buyerView(order.id);
    expect(view.status).toBe("PAID");
    expect(subOf(view, storeB).status).toBe("CANCELLED");
    expect(view.statusHistory.at(-1)).toMatchObject({ status: "CANCELLED", notes: "Cancelled by the seller: Out of stock" });
    const mail = await prisma.emailQueue.findFirst({ where: { to: buyer.email, subject: { contains: `${order.orderNumber}-2` } } });
    expect(mail?.body).toContain("Out of stock");

    // A cancelled part can't be shipped; the others ship and close the order.
    expect((await ship(order.id, storeB)).status).toBe(409);
    await ship(order.id, storeA).expect(200);
    const last = await ship(order.id, storeC);
    expect(last.status).toBe(200);
    expect((await buyerView(order.id)).status).toBe("SHIPPED");
  });

  it("refuses to cancel a part that has shipped", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    await ship(order.id, storeA).expect(200);
    const res = await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(storeA.auth).send({ reason: "Changed my mind" });
    expect(res.status).toBe(409);
  });

  it("lets the buyer drop a paid store before it starts, but not an unpaid one or one in progress", async () => {
    const { b, order } = await threeStoreOrder();
    const unpaid = subOf(order, storeB);
    expect((await api().post(`/api/v1/orders/${order.id}/stores/${unpaid.id}/cancel`).set(buyer.auth).send({})).status).toBe(409);

    await pay(order.id).expect(200);
    await api().post(`/api/v1/supplier/orders/${order.id}/process`).set(storeA.auth).expect(200);
    const started = subOf(order, storeA);
    expect((await api().post(`/api/v1/orders/${order.id}/stores/${started.id}/cancel`).set(buyer.auth).send({})).status).toBe(409);

    const res = await api().post(`/api/v1/orders/${order.id}/stores/${unpaid.id}/cancel`).set(buyer.auth).send({});
    expect(res.status).toBe(200);
    expect(subOf(res.body.order, storeB).status).toBe("CANCELLED");
    expect(res.body.order.status).toBe("PROCESSING");
    expect(await productStock(b.id)).toBe(5);

    // Someone else's order: 404.
    const stranger = await createUser("BUYER");
    expect((await api().post(`/api/v1/orders/${order.id}/stores/${unpaid.id}/cancel`).set(stranger.auth).send({})).status).toBe(404);
  });

  it("cancels the order once every store has cancelled", async () => {
    const a = await createProduct(storeA.id, categories.books.id, { price: 10, stock: 5 });
    const b = await createProduct(storeB.id, categories.books.id, { price: 20, stock: 5 });
    const order = await placeOrder(buyer, [{ productId: a.id, quantity: 1 }, { productId: b.id, quantity: 1 }]);
    await pay(order.id).expect(200);
    await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(storeA.auth).send({ reason: "Damaged" }).expect(200);
    await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(storeB.auth).send({ reason: "Out of stock" }).expect(200);
    expect((await buyerView(order.id)).status).toBe("CANCELLED");
  });

  it("still lets the buyer cancel the whole order before anyone starts", async () => {
    const { a, b, c, order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    const res = await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    expect(res.body.order.status).toBe("CANCELLED");
    expect(res.body.order.subOrders.every((s: Sub) => s.status === "CANCELLED")).toBe(true);
    for (const p of [a, b, c]) expect(await productStock(p.id)).toBe(5);
  });
});

describe("admin and money", () => {
  it("lets an admin refund one store's part and keeps it out of revenue and commission", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    const subC = subOf(order, storeC);
    const res = await api().post(`/api/v1/admin/orders/${order.id}/stores/${subC.id}/refund`).set(admin.auth).send({});
    expect(res.status).toBe(200);
    expect(subOf(res.body.order, storeC).status).toBe("REFUNDED");
    expect(res.body.order.status).toBe("PAID");

    const dash = await api().get("/api/v1/admin/dashboard").set(admin.auth);
    expect(dash.body.revenue.allTime).toBe("50.00");
    expect(dash.body.commission).toMatchObject({ allTime: "5.00", rate: "0.1000" });
  });

  it("moves one store's part from the admin panel, and never to PAID", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    const subA = subOf(order, storeA);
    const paidAgain = await api().post(`/api/v1/admin/orders/${order.id}/stores/${subA.id}/status`).set(admin.auth).send({ status: "PAID" });
    expect(paidAgain.status).toBe(403);
    const res = await api().post(`/api/v1/admin/orders/${order.id}/stores/${subA.id}/status`).set(admin.auth).send({ status: "PROCESSING" });
    expect(res.status).toBe(200);
    expect(subOf(res.body.order, storeA).status).toBe("PROCESSING");
    expect(res.body.order.status).toBe("PROCESSING");
  });

  it("moves the whole order only when every open store can make that move", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    await ship(order.id, storeA).expect(200);
    const mixed = await api().post(`/api/v1/admin/orders/${order.id}/status`).set(admin.auth).send({ status: "SHIPPED" });
    expect(mixed.status).toBe(409);
    expect(mixed.body.error).toMatch(/one by one/);
    // Refunding works from any paid stage, so it applies to all of them.
    const refund = await api().post(`/api/v1/admin/orders/${order.id}/refund`).set(admin.auth).send({});
    expect(refund.status).toBe(200);
    expect(refund.body.order.status).toBe("REFUNDED");
    expect(refund.body.order.subOrders.every((s: Sub) => s.status === "REFUNDED")).toBe(true);
  });

  it("shows each seller their earnings after the 10% commission", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    await ship(order.id, storeB).expect(200);
    const subB = subOf(order, storeB);
    await api().post(`/api/v1/orders/${order.id}/stores/${subB.id}/confirm-delivery`).set(buyer.auth).expect(200);

    const b = await api().get("/api/v1/supplier/dashboard").set(storeB.auth);
    expect(b.body.earnings).toEqual({
      commissionRate: "0.1000",
      earned: { gross: "40.00", commission: "4.00", payout: "36.00" },
      pending: { gross: "0.00", commission: "0.00", payout: "0.00" },
    });
    const c = await api().get("/api/v1/supplier/dashboard").set(storeC.auth);
    expect(c.body.earnings.pending).toEqual({ gross: "99.99", commission: "10.00", payout: "89.99" });
    expect(c.body.pendingShipments).toBe(1);
    expect(c.body.recentOrders[0].orderNumber).toBe(`${order.orderNumber}-3`);
  });

  it("lists a seller's sub-orders by their own status", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    await ship(order.id, storeA).expect(200);
    const shipped = await api().get("/api/v1/supplier/orders?status=SHIPPED").set(storeA.auth);
    expect(shipped.body.data).toHaveLength(1);
    expect(shipped.body.data[0]).toMatchObject({ id: order.id, status: "SHIPPED", allShipped: true });
    const stillPaid = await api().get("/api/v1/supplier/orders?status=SHIPPED").set(storeB.auth);
    expect(stillPaid.body.data).toHaveLength(0);
  });

  it("shows each store's status on the public tracking page", async () => {
    const { order } = await threeStoreOrder();
    await pay(order.id).expect(200);
    await ship(order.id, storeA, "TRK-1").expect(200);
    const res = await api().post("/api/v1/track-order").send({ orderNumber: order.orderNumber, email: buyer.email });
    expect(res.status).toBe(200);
    const statuses = Object.fromEntries(res.body.order.items.map((i: { trackingNumber: string | null; status: string }) => [i.status, i.trackingNumber]));
    expect(statuses).toMatchObject({ SHIPPED: "TRK-1", PAID: null });
  });
});
