import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { env } from "../src/config/env.js";
import { invalidateCatalog } from "../src/utils/cache.js";
import { api, createProduct, createUser, prisma, resetDb } from "./helpers.js";

// The cache is off in tests by default; this file turns it on (in-process
// store, REDIS_URL is cleared in setup-env).
let categories: Awaited<ReturnType<typeof resetDb>>;

beforeAll(() => {
  (env as { CACHE_ENABLED: boolean }).CACHE_ENABLED = true;
});

beforeEach(async () => {
  categories = await resetDb();
  // The helpers write straight to the DB, which the cache can't see.
  await invalidateCatalog();
});

afterAll(async () => {
  (env as { CACHE_ENABLED: boolean }).CACHE_ENABLED = false;
  await prisma.$disconnect();
});

describe("catalogue response cache", () => {
  it("serves the second identical request from the cache", async () => {
    const s = await createUser("SUPPLIER");
    await createProduct(s.id, categories.phones.id, { name: "Cached" });

    const first = await api().get("/api/v1/products?sort=newest");
    expect(first.headers["x-cache"]).toBe("MISS");
    const second = await api().get("/api/v1/products?sort=newest");
    expect(second.headers["x-cache"]).toBe("HIT");
    expect(second.body).toEqual(first.body);

    // A different query string is a different entry.
    const other = await api().get("/api/v1/products?sort=price_asc");
    expect(other.headers["x-cache"]).toBe("MISS");
  });

  it("drops cached pages when a seller edits a product", async () => {
    const s = await createUser("SUPPLIER");
    const p = await createProduct(s.id, categories.phones.id, { name: "Old name" });

    await api().get("/api/v1/products");
    expect((await api().get("/api/v1/products")).headers["x-cache"]).toBe("HIT");

    const edit = await api().patch(`/api/v1/supplier/products/${p.id}`).set(s.auth).send({ name: "New name" });
    expect(edit.status).toBe(200);

    const after = await api().get("/api/v1/products");
    expect(after.headers["x-cache"]).toBe("MISS");
    expect(after.body.data[0].name).toBe("New name");
  });

  it("keeps the cache for writes that can't change the catalogue", async () => {
    const s = await createUser("SUPPLIER");
    const buyer = await createUser("BUYER");
    const p = await createProduct(s.id, categories.phones.id);

    await api().get("/api/v1/products");
    const add = await api().post("/api/v1/cart/items").set(buyer.auth).send({ productId: p.id, quantity: 1 });
    expect(add.status).toBeLessThan(300);
    expect((await api().get("/api/v1/products")).headers["x-cache"]).toBe("HIT");
  });

  it("keeps the cache when a write fails", async () => {
    const s = await createUser("SUPPLIER");
    const p = await createProduct(s.id, categories.phones.id);
    await api().get("/api/v1/products");

    const bad = await api().patch(`/api/v1/supplier/products/${p.id}`).set(s.auth).send({ price: -5 });
    expect(bad.status).toBe(400);
    expect((await api().get("/api/v1/products")).headers["x-cache"]).toBe("HIT");
  });

  it("does not cache error responses", async () => {
    expect((await api().get("/api/v1/products/no-such-product")).status).toBe(404);
    const again = await api().get("/api/v1/products/no-such-product");
    expect(again.status).toBe(404);
    expect(again.headers["x-cache"]).toBe("MISS");
  });

  it("does not touch private routes", async () => {
    const buyer = await createUser("BUYER");
    const res = await api().get("/api/v1/cart").set(buyer.auth);
    expect(res.headers["x-cache"]).toBeUndefined();
  });
});
