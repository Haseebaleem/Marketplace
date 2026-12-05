import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { api, createProduct, createUser, prisma, resetDb, type TestUser } from "./helpers.js";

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

const add = (productId: string, quantity = 1, who = buyer) =>
  api().post("/api/v1/cart/items").set(who.auth).send({ productId, quantity });

describe("cart", () => {
  it("adds, merges quantities, and computes the subtotal", async () => {
    const a = await createProduct(supplier.id, categories.books.id, { price: 12.5, stock: 10 });
    const b = await createProduct(supplier.id, categories.books.id, { price: 3, stock: 10 });
    await add(a.id, 1).expect(201);
    await add(a.id, 2).expect(201);
    const res = await add(b.id, 1);
    expect(res.body.cart).toMatchObject({ itemCount: 4, subtotal: "40.50", hasIssues: false });
    expect(res.body.cart.items.find((i: { productId: string }) => i.productId === a.id).quantity).toBe(3);
  });

  it("rejects quantities above available stock", async () => {
    const p = await createProduct(supplier.id, categories.books.id, { stock: 2 });
    await add(p.id, 2).expect(201);
    const res = await add(p.id, 1);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("INSUFFICIENT_STOCK");
  });

  it("rejects inactive, flagged, out-of-stock, and suspended-supplier products", async () => {
    const inactive = await createProduct(supplier.id, categories.books.id, { active: false });
    const flagged = await createProduct(supplier.id, categories.books.id, { flagged: true });
    const empty = await createProduct(supplier.id, categories.books.id, { stock: 0 });
    const banned = await createUser("SUPPLIER", { suspended: true });
    const bannedProduct = await createProduct(banned.id, categories.books.id);

    expect((await add(inactive.id)).status).toBe(400);
    expect((await add(flagged.id)).status).toBe(400);
    expect((await add(empty.id)).status).toBe(409);
    expect((await add(bannedProduct.id)).status).toBe(400);
    expect((await add("00000000-0000-0000-0000-000000000000")).status).toBe(404);
  });

  it("only lets buyers use a cart", async () => {
    const p = await createProduct(supplier.id, categories.books.id);
    expect((await add(p.id, 1, supplier)).status).toBe(403);
    expect((await api().get("/api/v1/cart")).status).toBe(401);
  });

  it("updates quantity, removes items, and clears", async () => {
    const p = await createProduct(supplier.id, categories.books.id, { stock: 5 });
    const q = await createProduct(supplier.id, categories.books.id, { stock: 5 });
    await add(p.id);
    await add(q.id);
    const upd = await api().patch(`/api/v1/cart/items/${p.id}`).set(buyer.auth).send({ quantity: 4 });
    expect(upd.body.cart.itemCount).toBe(5);
    expect((await api().patch(`/api/v1/cart/items/${p.id}`).set(buyer.auth).send({ quantity: 6 })).status).toBe(409);
    expect((await api().patch(`/api/v1/cart/items/${p.id}`).set(buyer.auth).send({ quantity: 0 })).status).toBe(400);

    const del = await api().delete(`/api/v1/cart/items/${q.id}`).set(buyer.auth);
    expect(del.body.cart.items).toHaveLength(1);
    const cleared = await api().delete("/api/v1/cart").set(buyer.auth);
    expect(cleared.body.cart.items).toHaveLength(0);
  });

  it("flags lines whose product changed after it was added", async () => {
    const p = await createProduct(supplier.id, categories.books.id, { stock: 5 });
    const q = await createProduct(supplier.id, categories.books.id, { stock: 5, price: 7 });
    await add(p.id, 3);
    await add(q.id, 1);
    await prisma.product.update({ where: { id: p.id }, data: { stock: 2 } });

    const res = await api().get("/api/v1/cart").set(buyer.auth);
    const line = res.body.cart.items.find((i: { productId: string }) => i.productId === p.id);
    expect(line.issue).toBe("INSUFFICIENT_STOCK");
    expect(res.body.cart.hasIssues).toBe(true);
    // Lines with issues are excluded from the subtotal.
    expect(res.body.cart.subtotal).toBe("7.00");
  });
});
