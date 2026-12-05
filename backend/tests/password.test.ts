import jwt from "jsonwebtoken";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { api, createUser, prisma, resetDb, PASSWORD } from "./helpers.js";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

/** Pulls the reset token out of the queued email, as the user would click it. */
const tokenFromEmail = async (to: string) => {
  const mail = await prisma.emailQueue.findFirstOrThrow({ where: { to, subject: { contains: "Reset" } }, orderBy: { createdAt: "desc" } });
  const match = /token=([^\s]+)/.exec(mail.body);
  return decodeURIComponent(match![1]!);
};

describe("change password", () => {
  it("needs the current password", async () => {
    const buyer = await createUser("BUYER");
    const res = await api().post("/api/v1/auth/change-password").set(buyer.auth).send({ currentPassword: "WrongPass1", newPassword: "BrandNew123" });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe("currentPassword");
  });

  it("changes it, signs out other sessions and keeps this one", async () => {
    const buyer = await createUser("BUYER");
    const res = await api().post("/api/v1/auth/change-password").set(buyer.auth).send({ currentPassword: PASSWORD, newPassword: "BrandNew123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));

    // The old token is revoked; the new one works.
    expect((await api().get("/api/v1/auth/me").set(buyer.auth)).status).toBe(401);
    expect((await api().get("/api/v1/auth/me").set({ Authorization: `Bearer ${res.body.token}` })).status).toBe(200);

    expect((await api().post("/api/v1/auth/login").send({ email: buyer.email, password: PASSWORD })).status).toBe(401);
    expect((await api().post("/api/v1/auth/login").send({ email: buyer.email, password: "BrandNew123" })).status).toBe(200);
    expect(await prisma.auditLog.count({ where: { action: "PASSWORD_CHANGED" } })).toBe(1);
    expect(await prisma.emailQueue.count({ where: { to: buyer.email, subject: { contains: "changed" } } })).toBe(1);
  });

  it("rejects reusing the same password", async () => {
    const buyer = await createUser("BUYER");
    const res = await api().post("/api/v1/auth/change-password").set(buyer.auth).send({ currentPassword: PASSWORD, newPassword: PASSWORD });
    expect(res.status).toBe(400);
  });
});

describe("forgot / reset password", () => {
  it("answers the same way for unknown emails and sends nothing", async () => {
    const res = await api().post("/api/v1/auth/forgot-password").send({ email: "nobody@example.com" });
    expect(res.status).toBe(200);
    expect(await prisma.emailQueue.count()).toBe(0);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it("resets with the emailed link, once, and revokes old sessions", async () => {
    const seller = await createUser("SUPPLIER");
    const forgot = await api().post("/api/v1/auth/forgot-password").send({ email: seller.email.toUpperCase() });
    expect(forgot.status).toBe(200);
    const token = await tokenFromEmail(seller.email);

    // Only a hash is stored.
    const stored = await prisma.passwordResetToken.findFirstOrThrow();
    expect(stored.tokenHash).not.toContain(token);

    const reset = await api().post("/api/v1/auth/reset-password").send({ token, password: "Recovered123" });
    expect(reset.status).toBe(200);
    expect((await api().get("/api/v1/auth/me").set(seller.auth)).status).toBe(401);
    expect((await api().post("/api/v1/auth/login").send({ email: seller.email, password: "Recovered123" })).status).toBe(200);

    const again = await api().post("/api/v1/auth/reset-password").send({ token, password: "Another1234" });
    expect(again.status).toBe(400);
  });

  it("only the newest link works", async () => {
    const buyer = await createUser("BUYER");
    await api().post("/api/v1/auth/forgot-password").send({ email: buyer.email });
    const first = await tokenFromEmail(buyer.email);
    await prisma.emailQueue.deleteMany();
    await api().post("/api/v1/auth/forgot-password").send({ email: buyer.email });
    const second = await tokenFromEmail(buyer.email);

    expect((await api().post("/api/v1/auth/reset-password").send({ token: first, password: "Recovered123" })).status).toBe(400);
    expect((await api().post("/api/v1/auth/reset-password").send({ token: second, password: "Recovered123" })).status).toBe(200);
  });

  it("rejects expired links", async () => {
    const buyer = await createUser("BUYER");
    await api().post("/api/v1/auth/forgot-password").send({ email: buyer.email });
    const token = await tokenFromEmail(buyer.email);
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await api().post("/api/v1/auth/reset-password").send({ token, password: "Recovered123" })).status).toBe(400);
  });

  it("sends no link to suspended accounts", async () => {
    const buyer = await createUser("BUYER", { suspended: true });
    await api().post("/api/v1/auth/forgot-password").send({ email: buyer.email });
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });
});

describe("token hardening", () => {
  it("rejects tokens signed with another algorithm or without issuer/audience", async () => {
    const buyer = await createUser("BUYER");
    const secret = process.env.JWT_SECRET!;
    const noClaims = jwt.sign({ sub: buyer.id, role: "BUYER", ver: 0 }, secret);
    const hs512 = jwt.sign({ sub: buyer.id, role: "BUYER", ver: 0 }, secret, { algorithm: "HS512", issuer: "marketplace-api", audience: "marketplace-web" });
    for (const t of [noClaims, hs512]) {
      expect((await api().get("/api/v1/auth/me").set({ Authorization: `Bearer ${t}` })).status).toBe(401);
    }
  });
});
