import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import { api, createProduct, createUser, placeOrder, prisma, resetDb, type TestUser } from "./helpers.js";

const VALID_ID = "1000000008";
const OTHER_ID = "2000000006";

let cats: Awaited<ReturnType<typeof resetDb>>;
beforeEach(async () => {
  cats = await resetDb();
});

describe("public config", () => {
  it("reports how payments and identity work here", async () => {
    const res = await api().get("/api/v1/config");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ paymentProvider: "mock", nafathMode: "sandbox", baseCurrency: "SAR", vatRate: 0.15, sarPerUsd: 3.75 });
  });
});

describe("language preference", () => {
  it("is saved at sign-up and can be changed", async () => {
    const reg = await api()
      .post("/api/v1/auth/register")
      .send({ email: "lang@test.local", password: "Password123", name: "Lang", role: "BUYER", locale: "en" });
    expect(reg.status).toBe(201);
    expect(reg.body.user.locale).toBe("en");
    const auth = { Authorization: `Bearer ${reg.body.token}` };
    const res = await api().patch("/api/v1/auth/me/preferences").set(auth).send({ locale: "ar" });
    expect(res.body.user.locale).toBe("ar");
    expect((await api().patch("/api/v1/auth/me/preferences").set(auth).send({ locale: "fr" })).status).toBe(400);
  });
});

describe("emails in the user's language", () => {
  it("sends Arabic order emails to Arabic-speaking buyers", async () => {
    const seller = await createUser("SUPPLIER");
    const buyer = await createUser("BUYER", { locale: "ar" });
    const product = await createProduct(seller.id, cats.books.id, { price: 115 });
    const order = await placeOrder(buyer, [{ productId: product.id, quantity: 1 }]);
    const mail = await prisma.emailQueue.findFirstOrThrow({ where: { to: buyer.email } });
    expect(mail.subject).toBe(`تم استلام الطلب ${order.orderNumber}`);
    expect(mail.body).toContain("شامل ضريبة القيمة المضافة");
    expect(mail.body).toMatch(/115\.00\s*ر\.س/u);
  });
});

/** Starts a request, approves it in the sandbox "app", and polls once. */
const nafathFlow = async (user: TestUser | null, purpose: "LOGIN" | "VERIFY", nationalId: string) => {
  const start = await api()
    .post("/api/v1/auth/nafath/requests")
    .set(user?.auth ?? {})
    .send({ nationalId, purpose });
  expect(start.status).toBe(201);
  const { id, random } = start.body.request;
  await api().post(`/api/v1/auth/nafath/requests/${id}/sandbox`).send({ approve: true, random });
  return { id, poll: await api().get(`/api/v1/auth/nafath/requests/${id}`).set(user?.auth ?? {}) };
};

describe("Nafath identity verification", () => {
  it("rejects malformed and invalid ID numbers", async () => {
    const seller = await createUser("SUPPLIER", { verified: false });
    for (const nationalId of ["123", "3000000004", "1000000009"]) {
      const res = await api().post("/api/v1/auth/nafath/requests").set(seller.auth).send({ nationalId, purpose: "VERIFY" });
      expect(res.status).toBe(400);
    }
  });

  it("keeps unverified sellers from listing until Nafath confirms them", async () => {
    const seller = await createUser("SUPPLIER", { verified: false });
    const blocked = await api()
      .post("/api/v1/supplier/products")
      .set(seller.auth)
      .field("name", "Dates box")
      .field("description", "Premium Ajwa dates from Madinah.")
      .field("price", "45")
      .field("stock", "5")
      .field("categoryId", cats.books.id);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("IDENTITY_VERIFICATION_REQUIRED");

    // Wrong number in the app rejects the request.
    const first = await api().post("/api/v1/auth/nafath/requests").set(seller.auth).send({ nationalId: VALID_ID, purpose: "VERIFY" });
    const wrong = String(((Number(first.body.request.random) - 10 + 1) % 90) + 10);
    const rejected = await api().post(`/api/v1/auth/nafath/requests/${first.body.request.id}/sandbox`).send({ approve: true, random: wrong });
    expect(rejected.body.request.status).toBe("REJECTED");

    const { poll } = await nafathFlow(seller, "VERIFY", VALID_ID);
    expect(poll.status).toBe(200);
    expect(poll.body.request.status).toBe("COMPLETED");
    expect(poll.body.user).toMatchObject({ identityVerified: true, nationalIdLast4: "0008" });

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: seller.id } });
    expect(stored.nationalIdHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(VALID_ID);

    const me = await api().get("/api/v1/auth/me").set(seller.auth);
    expect(me.body.user.identityVerified).toBe(true);
  });

  it("links one ID to one account only, and hides requests from other users", async () => {
    const a = await createUser("BUYER");
    const b = await createUser("BUYER");
    await nafathFlow(a, "VERIFY", VALID_ID);
    const dup = await api().post("/api/v1/auth/nafath/requests").set(b.auth).send({ nationalId: VALID_ID, purpose: "VERIFY" });
    expect(dup.status).toBe(409);

    const mine = await api().post("/api/v1/auth/nafath/requests").set(b.auth).send({ nationalId: OTHER_ID, purpose: "VERIFY" });
    const peek = await api().get(`/api/v1/auth/nafath/requests/${mine.body.request.id}`).set(a.auth);
    expect(peek.status).toBe(404);
    expect((await api().post("/api/v1/auth/nafath/requests").send({ nationalId: OTHER_ID, purpose: "VERIFY" })).status).toBe(401);
  });

  it("signs a linked account in once per approval", async () => {
    const buyer = await createUser("BUYER");
    await nafathFlow(buyer, "VERIFY", VALID_ID);

    const { id, poll } = await nafathFlow(null, "LOGIN", VALID_ID);
    expect(poll.body.auth.user.id).toBe(buyer.id);
    const me = await api().get("/api/v1/auth/me").set({ Authorization: `Bearer ${poll.body.auth.token}` });
    expect(me.status).toBe(200);

    const replay = await api().get(`/api/v1/auth/nafath/requests/${id}`);
    expect(replay.status).toBe(403);

    const unknown = await nafathFlow(null, "LOGIN", OTHER_ID);
    expect(unknown.poll.body.error).toBe("NO_LINKED_ACCOUNT");
    expect(unknown.poll.body.auth).toBeUndefined();
  });

  it("expires requests that are not approved in time", async () => {
    const buyer = await createUser("BUYER");
    const start = await api().post("/api/v1/auth/nafath/requests").set(buyer.auth).send({ nationalId: VALID_ID, purpose: "VERIFY" });
    await prisma.nafathRequest.update({ where: { id: start.body.request.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const poll = await api().get(`/api/v1/auth/nafath/requests/${start.body.request.id}`).set(buyer.auth);
    expect(poll.body.request.status).toBe("EXPIRED");
  });
});

// ──────────────────────────────────────────────────────────────────────────
// Moyasar, with the gateway replaced by an in-memory fake
// ──────────────────────────────────────────────────────────────────────────

interface FakeInvoice {
  id: string;
  status: string;
  amount: number;
  currency: string;
  url: string;
  payments: Array<{ id: string; status: string; amount: number; currency: string; source: { company: string } }>;
}

const gateway = {
  invoices: new Map<string, FakeInvoice>(),
  refunds: [] as string[],
  /** The amount sent with each refund; undefined means "all of it". */
  refundAmounts: [] as Array<number | undefined>,
  failRefunds: false,
  created: [] as Array<Record<string, unknown>>,
  pay(invoiceId: string, amount?: number) {
    const inv = this.invoices.get(invoiceId)!;
    inv.status = "paid";
    inv.payments.push({ id: `pay_${invoiceId}`, status: "paid", amount: amount ?? inv.amount, currency: "SAR", source: { company: "mada" } });
  },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const fakeFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input);
  const path = url.replace(env.MOYASAR_API_URL, "");
  expect(init?.headers).toMatchObject({ Authorization: `Basic ${Buffer.from(`${env.MOYASAR_SECRET_KEY}:`).toString("base64")}` });
  if (path === "/invoices" && init?.method === "POST") {
    const body = JSON.parse(String(init.body)) as { amount: number; currency: string };
    gateway.created.push(body);
    const id = `inv_${gateway.invoices.size + 1}_abcdefgh`;
    const inv: FakeInvoice = { id, status: "initiated", amount: body.amount, currency: body.currency, url: `https://checkout.moyasar.test/${id}`, payments: [] };
    gateway.invoices.set(id, inv);
    return json(inv, 201);
  }
  const invoice = /^\/invoices\/(.+)$/.exec(path);
  if (invoice) {
    const inv = gateway.invoices.get(invoice[1]!);
    return inv ? json(inv) : json({ message: "not found" }, 404);
  }
  const refund = /^\/payments\/(.+)\/refund$/.exec(path);
  if (refund) {
    if (gateway.failRefunds) return json({ message: "down" }, 500);
    gateway.refunds.push(refund[1]!);
    gateway.refundAmounts.push((JSON.parse(String(init?.body ?? "{}")) as { amount?: number }).amount);
    return json({ id: refund[1], status: "refunded" });
  }
  return json({ message: "unexpected" }, 404);
});

describe("Moyasar payments", () => {
  let buyer: TestUser;
  let admin: TestUser;
  let productId: string;

  beforeEach(async () => {
    env.PAYMENT_PROVIDER = "moyasar";
    gateway.invoices.clear();
    gateway.refunds = [];
    gateway.refundAmounts = [];
    gateway.failRefunds = false;
    gateway.created = [];
    vi.stubGlobal("fetch", fakeFetch);
    const seller = await createUser("SUPPLIER");
    buyer = await createUser("BUYER");
    admin = await createUser("ADMIN");
    productId = (await createProduct(seller.id, cats.books.id, { price: 57.5, stock: 5 })).id;
  });
  afterEach(() => {
    env.PAYMENT_PROVIDER = "mock";
    vi.unstubAllGlobals();
  });

  const checkout = async () => {
    const order = await placeOrder(buyer, [{ productId, quantity: 2 }]);
    const session = await api().post(`/api/v1/orders/${order.id}/payment-session`).set(buyer.auth).send({ locale: "ar" });
    expect(session.status).toBe(201);
    const invoiceId = [...gateway.invoices.keys()].at(-1)!;
    return { order, session: session.body, invoiceId };
  };

  it("opens a SAR invoice in halalas, reuses it, and refuses the test card form", async () => {
    const { order, session, invoiceId } = await checkout();
    expect(session.url).toBe(`https://checkout.moyasar.test/${invoiceId}`);
    expect(gateway.created[0]).toMatchObject({
      amount: 11500,
      currency: "SAR",
      callback_url: "https://api.example.test/api/v1/payments/moyasar/callback",
    });
    expect(String(gateway.created[0]!.success_url)).toContain(`/orders/${order.id}?payment=return`);

    const again = await api().post(`/api/v1/orders/${order.id}/payment-session`).set(buyer.auth).send({});
    expect(again.body.url).toBe(session.url);
    expect(gateway.invoices.size).toBe(1);

    const mock = await api().post(`/api/v1/orders/${order.id}/pay`).set(buyer.auth).send({ cardNumber: "4242424242424242", expiry: "12/30", cvc: "123" });
    expect(mock.status).toBe(403);

    const other = await createUser("BUYER");
    expect((await api().post(`/api/v1/orders/${order.id}/payment-session`).set(other.auth).send({})).status).toBe(404);
  });

  it("marks the order paid only after Moyasar says so, once", async () => {
    const { order, invoiceId } = await checkout();
    const early = await api().post(`/api/v1/orders/${order.id}/payment-verify`).set(buyer.auth);
    expect(early.body.order.status).toBe("PENDING");

    gateway.pay(invoiceId);
    const res = await api().post(`/api/v1/orders/${order.id}/payment-verify`).set(buyer.auth);
    expect(res.body.order.status).toBe("PAID");
    expect(res.body.order.paymentRef).toBe(`pay_${invoiceId}`);
    expect(res.body.order.payments[0]).toMatchObject({ status: "PAID", method: "mada", amount: "115.00", currency: "SAR" });
    expect(res.body.order.vatAmount).toBe("15.00");

    // The callback for the same invoice changes nothing.
    const cb = await api().post("/api/v1/payments/moyasar/callback").send({ id: invoiceId, status: "paid" });
    expect(cb.status).toBe(200);
    const history = await prisma.orderStatusHistory.count({ where: { orderId: order.id, status: "PAID" } });
    expect(history).toBe(1);
  });

  it("ignores a forged callback and a paid amount that doesn't match", async () => {
    const { order, invoiceId } = await checkout();
    await api().post("/api/v1/payments/moyasar/callback").send({ id: invoiceId, status: "paid", amount: 11500 });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");

    gateway.pay(invoiceId, 100);
    await api().post("/api/v1/payments/moyasar/callback").send({ id: invoiceId });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
    expect((await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } })).status).toBe("FAILED");
  });

  it("refunds the card when a paid order is cancelled, and stops if the refund fails", async () => {
    const { order, invoiceId } = await checkout();
    gateway.pay(invoiceId);
    await api().post(`/api/v1/orders/${order.id}/payment-verify`).set(buyer.auth);

    gateway.failRefunds = true;
    const failed = await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    expect(failed.status).toBe(502);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");

    gateway.failRefunds = false;
    const ok = await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    expect(ok.status).toBe(200);
    expect(ok.body.order.status).toBe("CANCELLED");
    expect(gateway.refunds).toEqual([`pay_${invoiceId}`]);
    expect(ok.body.order.payments[0].status).toBe("REFUNDED");
  });

  it("refunds only one store's share when that store cancels, then the rest", async () => {
    const other = await createUser("SUPPLIER");
    const otherProduct = (await createProduct(other.id, cats.books.id, { price: 20, stock: 5 })).id;
    const order = await placeOrder(buyer, [{ productId, quantity: 2 }, { productId: otherProduct, quantity: 1 }]);
    await api().post(`/api/v1/orders/${order.id}/payment-session`).set(buyer.auth).send({ locale: "ar" });
    const invoiceId = [...gateway.invoices.keys()].at(-1)!;
    gateway.pay(invoiceId);
    await api().post(`/api/v1/orders/${order.id}/payment-verify`).set(buyer.auth).expect(200);

    const res = await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(other.auth).send({ reason: "Out of stock" });
    expect(res.status).toBe(200);
    expect(gateway.refundAmounts).toEqual([2000]);
    let payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
    expect(payment).toMatchObject({ status: "PAID", refundedAmount: 2000 });

    const all = await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    expect(all.body.order.status).toBe("CANCELLED");
    expect(gateway.refundAmounts).toEqual([2000, 11500]);
    payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
    expect(payment).toMatchObject({ status: "REFUNDED", refundedAmount: 13500 });
  });

  it("refunds through Moyasar when an admin refunds an order", async () => {
    const { order, invoiceId } = await checkout();
    gateway.pay(invoiceId);
    await api().post(`/api/v1/orders/${order.id}/payment-verify`).set(buyer.auth);
    const res = await api().post(`/api/v1/admin/orders/${order.id}/refund`).set(admin.auth).send({});
    expect(res.status).toBe(200);
    expect(gateway.refunds).toEqual([`pay_${invoiceId}`]);
  });

  it("sends back money paid for an order that was already cancelled", async () => {
    const { order, invoiceId } = await checkout();
    await api().post(`/api/v1/orders/${order.id}/cancel`).set(buyer.auth).send({});
    gateway.pay(invoiceId);
    await api().post("/api/v1/payments/moyasar/callback").send({ id: invoiceId });
    expect(gateway.refunds).toEqual([`pay_${invoiceId}`]);
    const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
    expect(payment.status).toBe("REFUNDED");
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("CANCELLED");
  });
});
