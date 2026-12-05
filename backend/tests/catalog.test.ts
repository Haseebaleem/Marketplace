import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { api, createProduct, createUser, prisma, resetDb } from "./helpers.js";

let categories: Awaited<ReturnType<typeof resetDb>>;

beforeEach(async () => {
  categories = await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("public catalogue", () => {
  it("only lists active, unflagged products from non-suspended suppliers", async () => {
    const good = await createUser("SUPPLIER");
    const banned = await createUser("SUPPLIER", { suspended: true });
    const visible = await createProduct(good.id, categories.phones.id, { name: "Visible" });
    await createProduct(good.id, categories.phones.id, { name: "Inactive", active: false });
    await createProduct(good.id, categories.phones.id, { name: "Flagged", flagged: true });
    await createProduct(banned.id, categories.phones.id, { name: "Banned seller" });

    const res = await api().get("/api/v1/products");
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { id: string }) => p.id)).toEqual([visible.id]);
    expect(res.body.data[0]).toMatchObject({
      name: "Visible",
      price: "10.00",
      category: { slug: "phones" },
      store: { storeSlug: expect.any(String) },
    });
  });

  it("searches name and description case-insensitively", async () => {
    const s = await createUser("SUPPLIER");
    await createProduct(s.id, categories.phones.id, { name: "Blue Widget" });
    await createProduct(s.id, categories.books.id, { name: "Novel", description: "A story about a WIDGET maker" });
    await createProduct(s.id, categories.books.id, { name: "Cookbook" });
    const res = await api().get("/api/v1/products?search=widget");
    expect(res.body.data.map((p: { name: string }) => p.name).sort()).toEqual(["Blue Widget", "Novel"]);
  });

  it("includes descendant categories when filtering by a parent", async () => {
    const s = await createUser("SUPPLIER");
    await createProduct(s.id, categories.phones.id, { name: "Phone" });
    await createProduct(s.id, categories.electronics.id, { name: "Gadget" });
    await createProduct(s.id, categories.books.id, { name: "Book" });
    const res = await api().get("/api/v1/products?category=electronics&sort=name_asc");
    expect(res.body.data.map((p: { name: string }) => p.name)).toEqual(["Gadget", "Phone"]);
    const none = await api().get("/api/v1/products?category=does-not-exist");
    expect(none.body.data).toEqual([]);
  });

  it("filters by price range, sorts, and paginates", async () => {
    const s = await createUser("SUPPLIER");
    for (const price of [5, 15, 25, 35, 45]) {
      await createProduct(s.id, categories.books.id, { name: `P${price}`, price });
    }
    const range = await api().get("/api/v1/products?minPrice=10&maxPrice=40&sort=price_desc");
    expect(range.body.data.map((p: { price: string }) => p.price)).toEqual(["35.00", "25.00", "15.00"]);

    const page2 = await api().get("/api/v1/products?sort=price_asc&limit=2&page=2");
    expect(page2.body.data.map((p: { price: string }) => p.price)).toEqual(["25.00", "35.00"]);
    expect(page2.body.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });

    const bad = await api().get("/api/v1/products?minPrice=50&maxPrice=10");
    expect(bad.status).toBe(400);
  });

  it("serves product detail with breadcrumb and 404s hidden products", async () => {
    const s = await createUser("SUPPLIER", { storeName: "Gadget Hub" });
    const p = await createProduct(s.id, categories.phones.id, { name: "Detail Phone" });
    const hidden = await createProduct(s.id, categories.phones.id, { active: false });

    const res = await api().get(`/api/v1/products/${p.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.product.categoryPath.map((c: { slug: string }) => c.slug)).toEqual([
      "electronics",
      "phones",
    ]);
    expect(res.body.product.store.storeName).toBe("Gadget Hub");

    expect((await api().get(`/api/v1/products/${hidden.slug}`)).status).toBe(404);
    expect((await api().get("/api/v1/products/nope")).status).toBe(404);
  });

  it("returns related products from the same category", async () => {
    const s = await createUser("SUPPLIER");
    const a = await createProduct(s.id, categories.phones.id);
    const b = await createProduct(s.id, categories.phones.id);
    await createProduct(s.id, categories.books.id);
    const res = await api().get(`/api/v1/products/${a.slug}/related`);
    expect(res.body.products.map((p: { id: string }) => p.id)).toEqual([b.id]);
  });

  it("serves a public store page and hides suspended stores", async () => {
    const s = await createUser("SUPPLIER", { storeName: "Corner Shop" });
    await createProduct(s.id, categories.books.id);
    await createProduct(s.id, categories.books.id, { active: false });
    const profile = await prisma.supplierProfile.findUniqueOrThrow({ where: { userId: s.id } });

    const res = await api().get(`/api/v1/stores/${profile.storeSlug}`);
    expect(res.status).toBe(200);
    expect(res.body.store).toMatchObject({ storeName: "Corner Shop", productCount: 1 });
    expect(res.body.products.data).toHaveLength(1);

    await prisma.user.update({ where: { id: s.id }, data: { suspended: true } });
    expect((await api().get(`/api/v1/stores/${profile.storeSlug}`)).status).toBe(404);
  });

  it("returns the category tree", async () => {
    const res = await api().get("/api/v1/categories");
    expect(res.body.categories.map((c: { slug: string }) => c.slug)).toEqual(["books", "electronics"]);
    expect(res.body.categories[1].children[0].slug).toBe("phones");
  });
});
