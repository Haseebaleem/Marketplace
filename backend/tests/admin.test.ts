import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  CARD,
  PASSWORD,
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
let admin: TestUser;
let buyer: TestUser;
let supplier: TestUser;

beforeEach(async () => {
  categories = await resetDb();
  admin = await createUser("ADMIN");
  buyer = await createUser("BUYER");
  supplier = await createUser("SUPPLIER");
});

afterAll(async () => {
  await prisma.$disconnect();
});

const paidOrder = async (price = 10, quantity = 2) => {
  const p = await createProduct(supplier.id, categories.books.id, { price, stock: 10 });
  const order = await placeOrder(buyer, [{ productId: p.id, quantity }]);
  await api().post(`/api/v1/orders/${order.id}/pay`).set(buyer.auth).send(CARD).expect(200);
  return { product: p, order };
};

describe("admin access", () => {
  it("is admin-only", async () => {
    for (const who of [buyer, supplier]) {
      expect((await api().get("/api/v1/admin/dashboard").set(who.auth)).status).toBe(403);
    }
    expect((await api().get("/api/v1/admin/dashboard")).status).toBe(401);
  });
});

describe("dashboard", () => {
  it("aggregates users, products, orders and revenue", async () => {
    await paidOrder(12.5, 2);
    const p = await createProduct(supplier.id, categories.books.id, { flagged: true });
    void p;
    const res = await api().get("/api/v1/admin/dashboard").set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.users).toMatchObject({ total: 3, buyers: 1, suppliers: 1, admins: 1 });
    expect(res.body.products).toMatchObject({ total: 2, active: 1, flagged: 1 });
    expect(res.body.orders.byStatus.PAID).toBe(1);
    expect(res.body.revenue).toEqual({ allTime: "25.00", last30Days: "25.00" });
    expect(res.body.revenueByDay).toHaveLength(30);
    expect(res.body.revenueByDay[29]).toMatchObject({ revenue: "25.00", orders: 1 });
    expect(res.body.topSuppliers[0]).toMatchObject({ supplierId: supplier.id, revenue: "25.00", unitsSold: 2 });
  });
});

describe("user management", () => {
  it("suspends a supplier: login blocked, products hidden, then reinstated", async () => {
    const product = await createProduct(supplier.id, categories.books.id);
    const res = await api()
      .patch(`/api/v1/admin/users/${supplier.id}/suspension`)
      .set(admin.auth)
      .send({ suspended: true, reason: "Fake listings" });
    expect(res.body).toMatchObject({ changed: true, user: { suspended: true } });
    expect(await prisma.auditLog.count({ where: { action: "USER_SUSPENDED" } })).toBe(1);

    const login = await api().post("/api/v1/auth/login").send({ email: supplier.email, password: PASSWORD });
    expect(login.status).toBe(403);
    expect((await api().get(`/api/v1/products/${product.slug}`)).status).toBe(404);

    await api()
      .patch(`/api/v1/admin/users/${supplier.id}/suspension`)
      .set(admin.auth)
      .send({ suspended: false })
      .expect(200);
    expect((await api().get(`/api/v1/products/${product.slug}`)).status).toBe(200);
  });

  it("refuses to suspend yourself or another admin", async () => {
    const other = await createUser("ADMIN");
    for (const id of [admin.id, other.id]) {
      const res = await api()
        .patch(`/api/v1/admin/users/${id}/suspension`)
        .set(admin.auth)
        .send({ suspended: true });
      expect(res.status).toBe(403);
    }
  });

  it("lists and filters users", async () => {
    const res = await api().get("/api/v1/admin/users?role=SUPPLIER").set(admin.auth);
    expect(res.body.data.map((u: { id: string }) => u.id)).toEqual([supplier.id]);
    const search = await api().get(`/api/v1/admin/users?search=${encodeURIComponent(buyer.email)}`).set(admin.auth);
    expect(search.body.data).toHaveLength(1);
  });
});

describe("product moderation", () => {
  it("flagging hides the product and removes it from carts; unflag restores", async () => {
    const p = await createProduct(supplier.id, categories.books.id);
    await api().post("/api/v1/cart/items").set(buyer.auth).send({ productId: p.id }).expect(201);

    const flag = await api().post(`/api/v1/admin/products/${p.id}/flag`).set(admin.auth).send({ reason: "Counterfeit" });
    expect(flag.body.product).toMatchObject({ flagged: true, flagReason: "Counterfeit" });
    expect(await prisma.cartItem.count()).toBe(0);
    expect((await api().get(`/api/v1/products/${p.slug}`)).status).toBe(404);

    const flagged = await api().get("/api/v1/admin/products?flagged=true").set(admin.auth);
    expect(flagged.body.data.map((x: { id: string }) => x.id)).toEqual([p.id]);

    await api().post(`/api/v1/admin/products/${p.id}/unflag`).set(admin.auth).expect(200);
    expect((await api().get(`/api/v1/products/${p.slug}`)).status).toBe(200);
  });

  it("removes products: hard when never ordered, soft+flag when ordered", async () => {
    const fresh = await createProduct(supplier.id, categories.books.id);
    const r1 = await api().delete(`/api/v1/admin/products/${fresh.id}`).set(admin.auth).send({});
    expect(r1.body.mode).toBe("hard");

    const { product } = await paidOrder();
    const r2 = await api().delete(`/api/v1/admin/products/${product.id}`).set(admin.auth).send({ reason: "Policy" });
    expect(r2.body.mode).toBe("soft");
    const row = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(row).toMatchObject({ active: false, flagged: true, flagReason: "Policy" });
  });
});

describe("order administration", () => {
  it("refunds with stock restoration", async () => {
    const { product, order } = await paidOrder(10, 3);
    expect(await productStock(product.id)).toBe(7);
    const res = await api().post(`/api/v1/admin/orders/${order.id}/refund`).set(admin.auth).send({ notes: "Damaged" });
    expect(res.body.order.status).toBe("REFUNDED");
    expect(await productStock(product.id)).toBe(10);
    // Terminal: can't refund twice.
    const again = await api().post(`/api/v1/admin/orders/${order.id}/refund`).set(admin.auth).send({});
    expect(again.status).toBe(409);
  });

  it("enforces the state machine and never lets an admin mark an order paid", async () => {
    const p = await createProduct(supplier.id, categories.books.id);
    const order = await placeOrder(buyer, [{ productId: p.id, quantity: 1 }]);
    const paid = await api().post(`/api/v1/admin/orders/${order.id}/status`).set(admin.auth).send({ status: "PAID" });
    expect(paid.status).toBe(403);
    const skip = await api().post(`/api/v1/admin/orders/${order.id}/status`).set(admin.auth).send({ status: "SHIPPED" });
    expect(skip.status).toBe(409);
  });

  it("can ship an order on behalf of suppliers", async () => {
    const { order } = await paidOrder();
    await api().post(`/api/v1/admin/orders/${order.id}/status`).set(admin.auth).send({ status: "PROCESSING" }).expect(200);
    const res = await api().post(`/api/v1/admin/orders/${order.id}/status`).set(admin.auth).send({ status: "SHIPPED" });
    expect(res.body.order.status).toBe("SHIPPED");
    expect(res.body.order.items.every((i: { shippedAt: string | null }) => i.shippedAt)).toBe(true);
  });

  it("lists orders with search and status filter", async () => {
    const { order } = await paidOrder();
    const byNumber = await api().get(`/api/v1/admin/orders?search=${order.orderNumber}`).set(admin.auth);
    expect(byNumber.body.data).toHaveLength(1);
    const pending = await api().get("/api/v1/admin/orders?status=PENDING").set(admin.auth);
    expect(pending.body.data).toHaveLength(0);
  });
});

describe("categories", () => {
  it("creates, renames, re-parents and deletes with safety checks", async () => {
    const created = await api().post("/api/v1/admin/categories").set(admin.auth).send({ name: "Tablets", parentId: categories.electronics.id });
    expect(created.status).toBe(201);
    expect(created.body.category.slug).toBe("tablets");

    // Cycle: electronics can't move under its own descendant.
    const cycle = await api()
      .patch(`/api/v1/admin/categories/${categories.electronics.id}`)
      .set(admin.auth)
      .send({ parentId: created.body.category.id });
    expect(cycle.status).toBe(400);

    const renamed = await api().patch(`/api/v1/admin/categories/${created.body.category.id}`).set(admin.auth).send({ name: "Tablets & E-readers" });
    expect(renamed.body.category.slug).toBe("tablets-e-readers");

    // Has children → can't delete.
    expect((await api().delete(`/api/v1/admin/categories/${categories.electronics.id}`).set(admin.auth)).status).toBe(409);
    // Has products → can't delete.
    await createProduct(supplier.id, categories.books.id);
    expect((await api().delete(`/api/v1/admin/categories/${categories.books.id}`).set(admin.auth)).status).toBe(409);
    // Empty leaf → deleted.
    expect((await api().delete(`/api/v1/admin/categories/${created.body.category.id}`).set(admin.auth)).status).toBe(200);
  });
});

describe("audit log viewer", () => {
  it("filters by action, entity and user", async () => {
    const { order } = await paidOrder();
    const paid = await api().get("/api/v1/admin/audit-logs?action=ORDER_PAID").set(admin.auth);
    expect(paid.body.data).toHaveLength(1);
    expect(paid.body.data[0]).toMatchObject({ entityId: order.id, user: { id: buyer.id } });
    expect(paid.body.actions).toEqual(expect.arrayContaining(["ORDER_CREATED", "ORDER_PAID"]));

    const byEntity = await api().get(`/api/v1/admin/audit-logs?entityType=Order&entityId=${order.id}`).set(admin.auth);
    expect(byEntity.body.data.length).toBeGreaterThanOrEqual(2);

    const future = await api().get("/api/v1/admin/audit-logs?from=2999-01-01").set(admin.auth);
    expect(future.body.data).toHaveLength(0);
  });
});
