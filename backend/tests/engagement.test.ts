import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  ADDRESS,
  CARD,
  api,
  createProduct,
  createUser,
  placeOrder,
  prisma,
  resetDb,
  type TestUser,
} from "./helpers.js";

let categories: Awaited<ReturnType<typeof resetDb>>;

beforeEach(async () => {
  categories = await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

/** Places, pays, ships and confirms an order: the buyer now owns the product. */
const deliver = async (buyer: TestUser, supplier: TestUser, productId: string) => {
  const order = await placeOrder(buyer, [{ productId, quantity: 1 }]);
  await api().post(`/api/v1/orders/${order.id}/pay`).set(buyer.auth).send(CARD).expect(200);
  await api().post(`/api/v1/supplier/orders/${order.id}/ship`).set(supplier.auth).send({ trackingNumber: "TRK-1" }).expect(200);
  await api().post(`/api/v1/orders/${order.id}/confirm-delivery`).set(buyer.auth).expect(200);
  return order;
};

const review = (buyer: TestUser, productId: string, rating: number, body = "Solid product, works as described.") =>
  api().post("/api/v1/buyer/reviews").set(buyer.auth).send({ productId, rating, body });

describe("reviews", () => {
  it("only lets buyers with a delivered order review, and keeps the product rating in step", async () => {
    const supplier = await createUser("SUPPLIER");
    const product = await createProduct(supplier.id, categories.phones.id);
    const alice = await createUser("BUYER", { name: "Alice Smith" });
    const bob = await createUser("BUYER");

    // Ordered but not delivered yet: not allowed.
    await placeOrder(bob, [{ productId: product.id, quantity: 1 }]);
    expect((await review(bob, product.id, 5)).status).toBe(403);
    expect((await api().get(`/api/v1/buyer/reviews/eligibility/${product.id}`).set(bob.auth)).body.canReview).toBe(false);

    await deliver(alice, supplier, product.id);
    expect((await api().get(`/api/v1/buyer/reviews/eligibility/${product.id}`).set(alice.auth)).body.canReview).toBe(true);
    const created = await review(alice, product.id, 4);
    expect(created.status).toBe(201);
    expect(created.body.review).toMatchObject({ rating: 4, author: "Alice S.", hidden: false });

    // Editing updates in place: still one review.
    expect((await review(alice, product.id, 2, "Changed my mind after a week.")).status).toBe(200);
    const list = await api().get(`/api/v1/products/${product.slug}/reviews`);
    expect(list.body.pagination.total).toBe(1);
    expect(list.body.summary).toEqual({ average: "2.00", count: 1, distribution: [0, 1, 0, 0, 0] });
    expect(list.body.data[0].author).toBe("Alice S.");
    expect(JSON.stringify(list.body)).not.toContain(alice.email);

    const card = await api().get("/api/v1/products");
    expect(card.body.data[0]).toMatchObject({ ratingAvg: "2.00", ratingCount: 1 });
  });

  it("validates input and rejects other roles", async () => {
    const supplier = await createUser("SUPPLIER");
    const product = await createProduct(supplier.id, categories.phones.id);
    const buyer = await createUser("BUYER");
    expect((await review(buyer, product.id, 6)).status).toBe(400);
    expect((await review(buyer, product.id, 5, "short")).status).toBe(400);
    const res = await api().post("/api/v1/buyer/reviews").set(supplier.auth).send({ productId: product.id, rating: 5, body: "Great stuff, buy it." });
    expect(res.status).toBe(403);
  });

  it("hiding a review removes it from the page and the rating; deleting works too", async () => {
    const supplier = await createUser("SUPPLIER");
    const product = await createProduct(supplier.id, categories.phones.id);
    const admin = await createUser("ADMIN");
    const a = await createUser("BUYER");
    const b = await createUser("BUYER");
    await deliver(a, supplier, product.id);
    await deliver(b, supplier, product.id);
    await review(a, product.id, 5).expect(201);
    const bad = await review(b, product.id, 1, "Spam spam spam spam spam");

    const before = await api().get(`/api/v1/products/${product.slug}/reviews`);
    expect(before.body.summary.average).toBe("3.00");

    await api().patch(`/api/v1/admin/reviews/${bad.body.review.id}`).set(admin.auth).send({ hidden: true }).expect(200);
    const after = await api().get(`/api/v1/products/${product.slug}/reviews`);
    expect(after.body.summary).toMatchObject({ average: "5.00", count: 1 });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).ratingCount).toBe(1);
    // The author still sees it, flagged as hidden.
    const own = await api().get(`/api/v1/buyer/reviews/eligibility/${product.id}`).set(b.auth);
    expect(own.body.review.hidden).toBe(true);

    await api().delete(`/api/v1/buyer/reviews/${product.id}`).set(a.auth).expect(204);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).ratingCount).toBe(0);
    expect((await api().get("/api/v1/admin/reviews").set(admin.auth)).body.pagination.total).toBe(1);
  });

  it("lists delivered purchases on the buyer's review page", async () => {
    const supplier = await createUser("SUPPLIER");
    const p1 = await createProduct(supplier.id, categories.phones.id);
    const p2 = await createProduct(supplier.id, categories.books.id);
    const buyer = await createUser("BUYER");
    await deliver(buyer, supplier, p1.id);
    await placeOrder(buyer, [{ productId: p2.id, quantity: 1 }]); // not delivered
    await review(buyer, p1.id, 5).expect(201);
    const res = await api().get("/api/v1/buyer/reviews").set(buyer.auth);
    expect(res.body.purchases).toHaveLength(1);
    expect(res.body.purchases[0]).toMatchObject({ product: { id: p1.id, available: true }, review: { rating: 5 } });
  });
});

describe("catalogue extras", () => {
  it("sorts by rating and popularity, filters in-stock and minimum rating", async () => {
    const supplier = await createUser("SUPPLIER");
    const hit = await createProduct(supplier.id, categories.phones.id, { name: "Hit" });
    const quiet = await createProduct(supplier.id, categories.phones.id, { name: "Quiet" });
    await createProduct(supplier.id, categories.phones.id, { name: "Gone", stock: 0 });
    const buyer = await createUser("BUYER");
    await deliver(buyer, supplier, hit.id);
    await review(buyer, hit.id, 5).expect(201);
    await prisma.product.update({ where: { id: quiet.id }, data: { ratingAvg: 3, ratingCount: 2 } });

    const popular = await api().get("/api/v1/products?sort=popular");
    expect(popular.body.data[0].name).toBe("Hit");
    const rated = await api().get("/api/v1/products?sort=rating");
    expect(rated.body.data.map((p: { name: string }) => p.name).slice(0, 2)).toEqual(["Hit", "Quiet"]);
    const inStock = await api().get("/api/v1/products?inStock=true");
    expect(inStock.body.data.map((p: { name: string }) => p.name)).not.toContain("Gone");
    const four = await api().get("/api/v1/products?minRating=4");
    expect(four.body.data.map((p: { name: string }) => p.name)).toEqual(["Hit"]);
  });

  it("lists stores with counts and suggests bought-together products", async () => {
    const s1 = await createUser("SUPPLIER", { storeName: "Alpha Goods" });
    const s2 = await createUser("SUPPLIER", { storeName: "Beta Books" });
    await createUser("SUPPLIER", { storeName: "Empty Shop" });
    const a = await createProduct(s1.id, categories.phones.id);
    const b = await createProduct(s2.id, categories.books.id);
    await createProduct(s1.id, categories.phones.id);
    const stores = await api().get("/api/v1/stores");
    expect(stores.body.data.map((s: { storeName: string }) => s.storeName)).toEqual(["Alpha Goods", "Beta Books"]);
    expect(stores.body.data[0].productCount).toBe(2);

    const buyer = await createUser("BUYER");
    const order = await placeOrder(buyer, [{ productId: a.id, quantity: 1 }, { productId: b.id, quantity: 1 }]);
    await api().post(`/api/v1/orders/${order.id}/pay`).set(buyer.auth).send(CARD).expect(200);
    const together = await api().get(`/api/v1/products/${a.slug}/bought-together`);
    expect(together.body.products.map((p: { id: string }) => p.id)).toEqual([b.id]);
  });
});

describe("wishlist", () => {
  it("saves, lists and removes products idempotently, buyers only", async () => {
    const supplier = await createUser("SUPPLIER");
    const p = await createProduct(supplier.id, categories.phones.id);
    const hidden = await createProduct(supplier.id, categories.phones.id, { flagged: true });
    const buyer = await createUser("BUYER");

    await api().put(`/api/v1/wishlist/${p.id}`).set(buyer.auth).expect(200);
    const twice = await api().put(`/api/v1/wishlist/${p.id}`).set(buyer.auth).expect(200);
    expect(twice.body.productIds).toEqual([p.id]);
    expect((await api().put(`/api/v1/wishlist/${hidden.id}`).set(buyer.auth)).status).toBe(404);

    const list = await api().get("/api/v1/wishlist").set(buyer.auth);
    expect(list.body.items[0].product).toMatchObject({ id: p.id, available: true });

    const removed = await api().delete(`/api/v1/wishlist/${p.id}`).set(buyer.auth).expect(200);
    expect(removed.body.productIds).toEqual([]);
    expect((await api().get("/api/v1/wishlist").set(supplier.auth)).status).toBe(403);
    expect((await api().get("/api/v1/wishlist")).status).toBe(401);
  });
});

describe("contact and order tracking", () => {
  it("stores contact messages, links signed-in senders, and lets admins resolve them", async () => {
    const admin = await createUser("ADMIN");
    const buyer = await createUser("BUYER");
    const body = { name: "Sam", email: "sam@example.com", subject: "Where is my parcel?", message: "Hello, my parcel has not arrived after ten days." };
    await api().post("/api/v1/contact").send(body).expect(201);
    await api().post("/api/v1/contact").set(buyer.auth).send(body).expect(201);
    expect((await api().post("/api/v1/contact").send({ ...body, message: "too short" })).status).toBe(400);

    const list = await api().get("/api/v1/admin/messages").set(admin.auth);
    expect(list.body.openCount).toBe(2);
    expect(list.body.data.map((m: { fromAccount: boolean }) => m.fromAccount).sort()).toEqual([false, true]);
    await api().patch(`/api/v1/admin/messages/${list.body.data[0].id}`).set(admin.auth).send({ resolved: true }).expect(200);
    expect((await api().get("/api/v1/admin/messages?resolved=false").set(admin.auth)).body.data).toHaveLength(1);
    expect((await api().get("/api/v1/admin/messages").set(buyer.auth)).status).toBe(403);
  });

  it("tracks an order by number + email without exposing private details", async () => {
    const supplier = await createUser("SUPPLIER");
    const p = await createProduct(supplier.id, categories.phones.id);
    const buyer = await createUser("BUYER");
    const order = await deliver(buyer, supplier, p.id);

    const res = await api().post("/api/v1/track-order").send({ orderNumber: order.orderNumber.toLowerCase(), email: buyer.email.toUpperCase() });
    expect(res.status).toBe(200);
    expect(res.body.order).toMatchObject({ orderNumber: order.orderNumber, status: "DELIVERED", itemCount: 1 });
    expect(res.body.order.items[0]).toMatchObject({ trackingNumber: "TRK-1" });
    expect(res.body.order.timeline.map((t: { status: string }) => t.status)).toEqual(["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED"]);
    const json = JSON.stringify(res.body);
    for (const secret of [ADDRESS.line1, buyer.email, "paymentRef", "totalAmount"]) expect(json).not.toContain(secret);

    const wrong = await api().post("/api/v1/track-order").send({ orderNumber: order.orderNumber, email: "someone@else.com" });
    const unknown = await api().post("/api/v1/track-order").send({ orderNumber: "MP-NOPE", email: buyer.email });
    expect(wrong.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(wrong.body.error).toBe(unknown.body.error);
  });
});
