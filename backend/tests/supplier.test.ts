import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  api,
  createProduct,
  createUser,
  imageBuffer,
  placeOrder,
  prisma,
  resetDb,
  type TestUser,
} from "./helpers.js";

let categories: Awaited<ReturnType<typeof resetDb>>;
let supplier: TestUser;

beforeEach(async () => {
  categories = await resetDb();
  supplier = await createUser("SUPPLIER");
});

afterAll(async () => {
  await prisma.$disconnect();
});

const createViaApi = async (name: string, images = 1) => {
  let req = api()
    .post("/api/v1/supplier/products")
    .set(supplier.auth)
    .field("name", name)
    .field("description", "A product description that is long enough.")
    .field("categoryId", categories.phones.id)
    .field("price", "19.99")
    .field("stock", "5");
  for (let i = 0; i < images; i += 1) {
    req = req.attach("images", await imageBuffer(i % 2 ? "png" : "jpeg"), `img${i}.jpg`);
  }
  return req;
};

describe("supplier products", () => {
  it("creates a product with processed WebP images and a thumbnail", async () => {
    const res = await createViaApi("Shiny Phone", 2);
    expect(res.status).toBe(201);
    expect(res.body.product.slug).toBe("shiny-phone");
    expect(res.body.product.images).toHaveLength(2);
    expect(res.body.product.images[0].url).toMatch(/^\/uploads\/products\/.+\.webp$/);
    expect(await prisma.auditLog.count({ where: { action: "PRODUCT_CREATED" } })).toBe(1);

    const served = await api().get(res.body.product.images[0].url);
    expect(served.status).toBe(200);
    // Frontend on another origin must be allowed to load it.
    expect(served.headers["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  it("requires at least one image", async () => {
    const res = await createViaApi("No Images", 0);
    expect(res.status).toBe(400);
  });

  it("rejects files that are not really images", async () => {
    const res = await api()
      .post("/api/v1/supplier/products")
      .set(supplier.auth)
      .field("name", "Fake image")
      .field("description", "A product description that is long enough.")
      .field("categoryId", categories.phones.id)
      .field("price", "5")
      .field("stock", "1")
      .attach("images", Buffer.from("definitely not an image"), {
        filename: "evil.jpg",
        contentType: "image/jpeg",
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not a valid image/i);
  });

  it("gives concurrent same-name products distinct slugs", async () => {
    const results = await Promise.all([1, 2, 3].map(() => createViaApi("Race Phone")));
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    const slugs = results.map((r) => r.body.product.slug).sort();
    expect(new Set(slugs).size).toBe(3);
  });

  it("enforces ownership on read, update, delete", async () => {
    const other = await createUser("SUPPLIER");
    const product = await createProduct(other.id, categories.phones.id);
    expect((await api().get(`/api/v1/supplier/products/${product.id}`).set(supplier.auth)).status).toBe(403);
    expect(
      (await api().patch(`/api/v1/supplier/products/${product.id}`).set(supplier.auth).send({ stock: 1 })).status,
    ).toBe(403);
    expect((await api().delete(`/api/v1/supplier/products/${product.id}`).set(supplier.auth)).status).toBe(403);
  });

  it("blocks buyers from supplier routes", async () => {
    const buyer = await createUser("BUYER");
    expect((await api().get("/api/v1/supplier/products").set(buyer.auth)).status).toBe(403);
  });

  it("updates fields and reports what changed", async () => {
    const product = await createProduct(supplier.id, categories.phones.id, { price: 10 });
    const res = await api()
      .patch(`/api/v1/supplier/products/${product.id}`)
      .set(supplier.auth)
      .send({ price: "12.50", stock: 10, active: false });
    expect(res.status).toBe(200);
    expect(res.body.changed.sort()).toEqual(["active", "price"]);
  });

  it("hard-deletes unordered products and soft-deletes ordered ones", async () => {
    const unordered = await createProduct(supplier.id, categories.phones.id);
    const del1 = await api().delete(`/api/v1/supplier/products/${unordered.id}`).set(supplier.auth);
    expect(del1.body).toEqual({ deleted: true, mode: "hard" });
    expect(await prisma.product.findUnique({ where: { id: unordered.id } })).toBeNull();

    const ordered = await createProduct(supplier.id, categories.phones.id);
    const buyer = await createUser("BUYER");
    await placeOrder(buyer, [{ productId: ordered.id, quantity: 1 }]);
    const del2 = await api().delete(`/api/v1/supplier/products/${ordered.id}`).set(supplier.auth);
    expect(del2.body).toEqual({ deleted: true, mode: "soft" });
    expect((await prisma.product.findUniqueOrThrow({ where: { id: ordered.id } })).active).toBe(false);
  });

  it("refuses to remove the last image and caps images at 5", async () => {
    const created = await createViaApi("Image Cap", 1);
    const id = created.body.product.id;
    const onlyImage = created.body.product.images[0].id;
    const last = await api().delete(`/api/v1/supplier/products/${id}/images/${onlyImage}`).set(supplier.auth);
    expect(last.status).toBe(409);

    let req = api().post(`/api/v1/supplier/products/${id}/images`).set(supplier.auth);
    for (let i = 0; i < 5; i += 1) req = req.attach("images", await imageBuffer(), `x${i}.jpg`);
    const tooMany = await req;
    expect(tooMany.status).toBe(400);
  });

  it("returns 400 for files over 5 MB instead of a 500", async () => {
    const big = Buffer.alloc(6 * 1024 * 1024, 1);
    const res = await api()
      .post("/api/v1/supplier/products")
      .set(supplier.auth)
      .field("name", "Huge")
      .attach("images", big, { filename: "big.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/5 MB/);
  });
});

describe("supplier dashboard + profile", () => {
  it("counts paid orders as pending shipments and sums revenue", async () => {
    const product = await createProduct(supplier.id, categories.phones.id, { price: 25 });
    const buyer = await createUser("BUYER");
    const order = await placeOrder(buyer, [{ productId: product.id, quantity: 2 }]);
    await api()
      .post(`/api/v1/orders/${order.id}/pay`)
      .set(buyer.auth)
      .send({ cardNumber: "4242424242424242", expiry: "12/30", cvc: "123" })
      .expect(200);

    const res = await api().get("/api/v1/supplier/dashboard").set(supplier.auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      totalProducts: 1,
      totalOrders: 1,
      pendingShipments: 1,
      revenue: { allTime: "50.00", last30Days: "50.00" },
    });
  });

  it("updates the store profile with a logo", async () => {
    const res = await api()
      .patch("/api/v1/supplier/profile")
      .set(supplier.auth)
      .field("storeName", "Renamed Store")
      .field("description", "Now with a description")
      .attach("logo", await imageBuffer("png"), "logo.png");
    expect(res.status).toBe(200);
    expect(res.body.changed.sort()).toEqual(["description", "logoUrl", "storeName"]);
    expect(res.body.profile.logoUrl).toMatch(/^\/uploads\/logos\//);
  });
});
