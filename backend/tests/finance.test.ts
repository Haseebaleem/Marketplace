import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { isValidSaudiIban } from "@marketplace/shared";
import { env } from "../src/config/env.js";
import { ZATCA_FIRST_PIH, decodeZatcaQr, sha256Base64, splitVat } from "../src/utils/zatca.js";
import { CARD, api, createProduct, createUser, placeOrder, prisma, resetDb, type TestUser } from "./helpers.js";

const IBAN = "SA0380000000608010167519";

let categories: Awaited<ReturnType<typeof resetDb>>;
let buyer: TestUser;
let storeA: TestUser;
let storeB: TestUser;
let admin: TestUser;

const setHold = (days: number) => {
  (env as { PAYOUT_HOLD_DAYS: number }).PAYOUT_HOLD_DAYS = days;
};

beforeEach(async () => {
  categories = await resetDb();
  buyer = await createUser("BUYER");
  storeA = await createUser("SUPPLIER");
  storeB = await createUser("SUPPLIER");
  admin = await createUser("ADMIN");
  setHold(0);
});
afterEach(() => setHold(7));
afterAll(async () => {
  await prisma.$disconnect();
});

type Sub = { id: string; supplierId: string };
const subOf = (order: { subOrders: Sub[] }, who: TestUser) => order.subOrders.find((s) => s.supplierId === who.id)!;

/** A 100.00 (2 × 50) + B 20.00, paid. */
const paidOrder = async () => {
  const a = await createProduct(storeA.id, categories.books.id, { price: 50, stock: 5 });
  const b = await createProduct(storeB.id, categories.books.id, { price: 20, stock: 5 });
  const order = await placeOrder(buyer, [
    { productId: a.id, quantity: 2 },
    { productId: b.id, quantity: 1 },
  ]);
  await api().post(`/api/v1/orders/${order.id}/pay`).set(buyer.auth).send(CARD).expect(200);
  return order;
};

const deliver = async (orderId: string, who: TestUser, subId: string) => {
  await api().post(`/api/v1/supplier/orders/${orderId}/ship`).set(who.auth).send({}).expect(200);
  await api().post(`/api/v1/orders/${orderId}/stores/${subId}/confirm-delivery`).set(buyer.auth).expect(200);
};

const addBank = (who: TestUser) =>
  api().patch("/api/v1/supplier/profile").set(who.auth).send({ iban: "sa03 8000 0000 6080 1016 7519", bankName: "Al Rajhi Bank", accountHolder: "Store A LLC" });

describe("Saudi IBAN", () => {
  it("checks the format and the mod-97 checksum", () => {
    expect(isValidSaudiIban(IBAN)).toBe(true);
    expect(isValidSaudiIban("SA0380000000608010167518")).toBe(false);
    expect(isValidSaudiIban("GB82WEST12345698765432")).toBe(false);
  });

  it("saves bank details on the store profile, normalized, and rejects a bad IBAN", async () => {
    const res = await addBank(storeA);
    expect(res.status).toBe(200);
    expect(res.body.profile).toMatchObject({ iban: IBAN, bankName: "Al Rajhi Bank", accountHolder: "Store A LLC" });
    const bad = await api().patch("/api/v1/supplier/profile").set(storeA.auth).send({ iban: "SA0000000000000000000000" });
    expect(bad.status).toBe(400);
  });
});

describe("seller payouts", () => {
  it("pays a seller what's delivered, after commission, and marks it paid out", async () => {
    const order = await paidOrder();
    await addBank(storeA).expect(200);
    await deliver(order.id, storeA, subOf(order, storeA).id);

    const balances = await api().get("/api/v1/admin/payouts").set(admin.auth);
    expect(balances.status).toBe(200);
    const a = balances.body.balances.find((b: { supplierId: string }) => b.supplierId === storeA.id);
    expect(a.available).toMatchObject({ gross: "100.00", commission: "10.00", amount: "90.00", count: 1 });
    expect(a.bank.iban).toBe(IBAN);
    // B hasn't delivered, so has nothing owed and isn't listed.
    expect(balances.body.balances.some((b: { supplierId: string }) => b.supplierId === storeB.id)).toBe(false);

    const res = await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-1001" });
    expect(res.status).toBe(201);
    expect(res.body.payout).toMatchObject({ amount: "90.00", grossAmount: "100.00", commission: "10.00", deductions: "0.00", reference: "TRX-1001" });
    expect(res.body.payout.iban).toMatch(/^SA03 .* 7519$/);
    expect(res.body.payout.lines).toHaveLength(1);

    // Paid out: nothing left, and paying again is refused.
    const again = await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-1002" });
    expect(again.status).toBe(409);

    const mine = await api().get("/api/v1/supplier/payouts").set(storeA.auth);
    expect(mine.body.balance.available.amount).toBe("0.00");
    expect(mine.body.balance.paidOutTotal).toBe("90.00");
    expect(mine.body.payouts).toHaveLength(1);
    const detail = await api().get(`/api/v1/supplier/payouts/${res.body.payout.id}`).set(storeA.auth);
    expect(detail.body.payout.lines[0]).toMatchObject({ kind: "credit", payout: "90.00" });
    // Another seller can't open it.
    expect((await api().get(`/api/v1/supplier/payouts/${res.body.payout.id}`).set(storeB.auth)).status).toBe(404);

    const log = await prisma.auditLog.findFirst({ where: { action: "PAYOUT_RECORDED" } });
    expect(log?.entityId).toBe(res.body.payout.id);
  });

  it("holds delivered money for the return window", async () => {
    setHold(7);
    const order = await paidOrder();
    await addBank(storeA).expect(200);
    await deliver(order.id, storeA, subOf(order, storeA).id);
    const mine = await api().get("/api/v1/supplier/payouts").set(storeA.auth);
    expect(mine.body.balance.available.amount).toBe("0.00");
    expect(mine.body.balance.held).toMatchObject({ amount: "90.00", count: 1 });
    expect(mine.body.balance.held.nextReleaseAt).toBeTruthy();
    const res = await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-1" });
    expect(res.status).toBe(409);
  });

  it("needs the seller's IBAN before paying", async () => {
    const order = await paidOrder();
    await deliver(order.id, storeA, subOf(order, storeA).id);
    const res = await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-1" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/bank details/);
  });

  it("takes a refund of a paid-out part back from the next payout", async () => {
    const first = await paidOrder();
    await addBank(storeA).expect(200);
    await deliver(first.id, storeA, subOf(first, storeA).id);
    await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-1" }).expect(201);

    // Refunded after being paid out.
    await api().post(`/api/v1/admin/orders/${first.id}/stores/${subOf(first, storeA).id}/refund`).set(admin.auth).send({}).expect(200);
    // A new delivery of 100.00 → owes 90.00 - 90.00 clawback = nothing.
    const second = await paidOrder();
    await deliver(second.id, storeA, subOf(second, storeA).id);
    let mine = await api().get("/api/v1/supplier/payouts").set(storeA.auth);
    expect(mine.body.balance.available).toMatchObject({ deductions: "90.00", amount: "0.00" });
    expect((await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-2" })).status).toBe(409);

    // One more delivery makes it positive: 180.00 - 90.00.
    const third = await paidOrder();
    await deliver(third.id, storeA, subOf(third, storeA).id);
    const res = await api().post("/api/v1/admin/payouts").set(admin.auth).send({ supplierId: storeA.id, reference: "TRX-3" });
    expect(res.status).toBe(201);
    expect(res.body.payout).toMatchObject({ amount: "90.00", grossAmount: "200.00", commission: "20.00", deductions: "90.00" });
    expect(res.body.payout.lines.filter((l: { kind: string }) => l.kind === "debit")).toHaveLength(1);
    mine = await api().get("/api/v1/supplier/payouts").set(storeA.auth);
    expect(mine.body.balance.available.amount).toBe("0.00");
    expect(mine.body.balance.paidOutTotal).toBe("180.00");
  });

  it("is admin only", async () => {
    expect((await api().get("/api/v1/admin/payouts").set(storeA.auth)).status).toBe(403);
    expect((await api().post("/api/v1/admin/payouts").set(storeA.auth).send({ supplierId: storeA.id, reference: "x123" })).status).toBe(403);
  });
});

describe("ZATCA e-invoices", () => {
  it("splits VAT out of a VAT-inclusive price", () => {
    expect(splitVat(11500)).toEqual({ net: 10000, vat: 1500, gross: 11500 });
  });

  it("issues a simplified tax invoice with a valid QR when the order is paid", async () => {
    const order = await paidOrder();
    const list = await api().get(`/api/v1/orders/${order.id}/invoices`).set(buyer.auth);
    expect(list.status).toBe(200);
    expect(list.body.invoices).toHaveLength(1);
    const summary = list.body.invoices[0];
    expect(summary).toMatchObject({ type: "INVOICE", totalInclVat: order.totalAmount });

    const { invoice } = (await api().get(`/api/v1/orders/${order.id}/invoices/${summary.id}`).set(buyer.auth)).body;
    expect(invoice.number).toMatch(/^INV-\d{4}-000001$/);
    expect(invoice.icv).toBe(1);
    expect(invoice.previousHash).toBe(ZATCA_FIRST_PIH);
    expect(invoice.lines).toHaveLength(2);
    expect(Number(invoice.totalExclVat) + Number(invoice.vatAmount)).toBeCloseTo(Number(invoice.totalInclVat), 2);
    expect(invoice.qrSvg).toMatch(/^<svg/);

    const qr = decodeZatcaQr(invoice.qr);
    expect(qr[1]).toBe(env.ZATCA_SELLER_NAME);
    expect(qr[2]).toBe(env.ZATCA_VAT_NUMBER);
    expect(qr[3]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(qr[4]).toBe(invoice.totalInclVat);
    expect(qr[5]).toBe(invoice.vatAmount);

    // Other buyers can't read it.
    const other = await createUser("BUYER");
    expect((await api().get(`/api/v1/orders/${order.id}/invoices/${summary.id}`).set(other.auth)).status).toBe(403);
  });

  it("issues a credit note when a paid store's part is cancelled, chained to the invoice", async () => {
    const order = await paidOrder();
    await api().post(`/api/v1/supplier/orders/${order.id}/cancel`).set(storeB.auth).send({ reason: "Out of stock" }).expect(200);
    const rows = await prisma.invoice.findMany({ where: { orderId: order.id }, orderBy: { icv: "asc" } });
    expect(rows.map((r) => r.type)).toEqual(["INVOICE", "CREDIT_NOTE"]);
    const [inv, cn] = rows;
    expect(cn!.refInvoiceId).toBe(inv!.id);
    expect(cn!.previousHash).toBe(inv!.hash);
    expect(cn!.totalInclVat.toFixed(2)).toBe("20.00");
    expect(cn!.xml).toContain("<cbc:InvoiceTypeCode name=\"0200000\">381</cbc:InvoiceTypeCode>");
    expect(cn!.xml).toContain(`<cbc:ID>${inv!.number}</cbc:ID>`);
    // The stored hash is of the document without its QR.
    const unsigned = cn!.xml.replace(/\n  <cac:AdditionalDocumentReference>\n    <cbc:ID>QR<\/cbc:ID>[\s\S]*?<\/cac:AdditionalDocumentReference>/, "");
    expect(sha256Base64(unsigned)).toBe(cn!.hash);
  });

  it("issues nothing for an unpaid order, and lists and downloads documents for the admin", async () => {
    const a = await createProduct(storeA.id, categories.books.id, { price: 50, stock: 5 });
    const unpaid = await placeOrder(buyer, [{ productId: a.id, quantity: 1 }]);
    expect((await api().get(`/api/v1/orders/${unpaid.id}/invoices`).set(buyer.auth)).body.invoices).toEqual([]);

    await paidOrder();
    const list = await api().get("/api/v1/admin/invoices").set(admin.auth);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    const xml = await api().get(`/api/v1/admin/invoices/${list.body.data[0].id}/xml`).set(admin.auth);
    expect(xml.status).toBe(200);
    expect(xml.headers["content-type"]).toMatch(/application\/xml/);
    expect(xml.text).toContain("<cbc:ProfileID>reporting:1.0</cbc:ProfileID>");
    expect((await api().get("/api/v1/admin/invoices").set(buyer.auth)).status).toBe(403);
  });
});
