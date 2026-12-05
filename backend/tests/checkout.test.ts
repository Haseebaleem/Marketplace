import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  ADDRESS,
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
let supplier: TestUser;

beforeEach(async () => {
  categories = await resetDb();
  buyer = await createUser("BUYER");
  supplier = await createUser("SUPPLIER");
});

afterAll(async () => {
  await prisma.$disconnect();
});

const checkout = (who: TestUser, body: object = { shippingAddress: ADDRESS }) =>
  api().post("/api/v1/orders/checkout").set(who.auth).send(body);

describe("checkout", () => {
  it("rejects an empty cart", async () => {
    const res = await checkout(buyer);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/empty/i);
  });

  it("validates the shipping address", async () => {
    const p = await createProduct(supplier.id, categories.books.id);
    await api().post("/api/v1/cart/items").set(buyer.auth).send({ productId: p.id });
    const res = await checkout(buyer, { shippingAddress: { ...ADDRESS, city: "" } });
    expect(res.status).toBe(400);
  });

  it("creates a PENDING order, decrements stock, snapshots prices, clears the cart", async () => {
    const a = await createProduct(supplier.id, categories.books.id, { price: 19.99, stock: 5, name: "Alpha" });
    const other = await createUser("SUPPLIER");
    const b = await createProduct(other.id, categories.books.id, { price: 5, stock: 5, name: "Beta" });

    const order = await placeOrder(buyer, [
      { productId: a.id, quantity: 2 },
      { productId: b.id, quantity: 1 },
    ]);
    expect(order.status).toBe("PENDING");
    expect(order.totalAmount).toBe("44.98");
    expect(order.orderNumber).toMatch(/^ORD-\d{8}-[0-9A-F]{6}$/);
    expect(order.items).toHaveLength(2);

    expect(await productStock(a.id)).toBe(3);
    expect(await productStock(b.id)).toBe(4);
    expect(await prisma.cartItem.count({ where: { buyerId: buyer.id } })).toBe(0);
    expect(await prisma.orderStatusHistory.count({ where: { orderId: order.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: "ORDER_CREATED" } })).toBe(1);
    expect(await prisma.emailQueue.count({ where: { to: buyer.email, subject: { contains: "received" } } })).toBe(1);

    // Snapshot survives later price changes.
    await prisma.product.update({ where: { id: a.id }, data: { price: 99, name: "Renamed" } });
    const view = await api().get(`/api/v1/orders/${order.id}`).set(buyer.auth);
    const line = view.body.order.items.find((i: { productId: string }) => i.productId === a.id);
    expect(line).toMatchObject({ productName: "Alpha", productPrice: "19.99", lineTotal: "39.98" });
  });

  it("refuses to oversell when stock dropped after the item was carted", async () => {
    const p = await createProduct(supplier.id, categories.books.id, { stock: 3 });
    await api().post("/api/v1/cart/items").set(buyer.auth).send({ productId: p.id, quantity: 3 });
    await prisma.product.update({ where: { id: p.id }, data: { stock: 1 } });
    const res = await checkout(buyer);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("INSUFFICIENT_STOCK");
    expect(res.body.details[0].message).toMatch(/Only 1/);
    expect(await productStock(p.id)).toBe(1);
    expect(await prisma.order.count()).toBe(0);
  });

  it("never oversells under concurrent checkouts (SELECT … FOR UPDATE)", async () => {
    const p = await createProduct(supplier.id, categories.books.id, { stock: 3 });
    const buyers = await Promise.all([1, 2, 3, 4, 5, 6].map(() => createUser("BUYER")));
    for (const b of buyers) {
      await api().post("/api/v1/cart/items").set(b.auth).send({ productId: p.id, quantity: 1 }).expect(201);
    }

    const results = await Promise.all(buyers.map((b) => checkout(b)));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(3);
    expect(statuses.filter((s) => s === 409)).toHaveLength(3);
    expect(await productStock(p.id)).toBe(0);
    expect(await prisma.orderItem.aggregate({ _sum: { quantity: true } })).toEqual({ _sum: { quantity: 3 } });
  });

  it("does not deadlock when concurrent carts share products in different orders", async () => {
    const x = await createProduct(supplier.id, categories.books.id, { stock: 50 });
    const y = await createProduct(supplier.id, categories.books.id, { stock: 50 });
    const buyers = await Promise.all([1, 2, 3, 4].map(() => createUser("BUYER")));
    for (const [i, b] of buyers.entries()) {
      const [first, second] = i % 2 ? [x, y] : [y, x];
      await api().post("/api/v1/cart/items").set(b.auth).send({ productId: first.id, quantity: 2 });
      await api().post("/api/v1/cart/items").set(b.auth).send({ productId: second.id, quantity: 3 });
    }
    const results = await Promise.all(buyers.map((b) => checkout(b)));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect((await productStock(x.id)) + (await productStock(y.id))).toBe(100 - 4 * 5);
  });

  it("saves the address to the buyer profile on request", async () => {
    const p = await createProduct(supplier.id, categories.books.id);
    await api().post("/api/v1/cart/items").set(buyer.auth).send({ productId: p.id });
    await checkout(buyer, { shippingAddress: ADDRESS, saveAddress: true }).expect(201);
    const profile = await api().get("/api/v1/buyer/profile").set(buyer.auth);
    expect(profile.body.profile.defaultAddress).toMatchObject({ city: "Testville" });
  });
});
