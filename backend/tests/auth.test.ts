import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { api, createUser, prisma, resetDb, PASSWORD } from "./helpers.js";

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("auth", () => {
  it("registers a buyer with a buyer profile, audit log and welcome email", async () => {
    const res = await api().post("/api/v1/auth/register").send({
      email: "New@Example.com",
      password: "hunter22A",
      name: "New Buyer",
      role: "BUYER",
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: "new@example.com", role: "BUYER" });
    expect(res.body.user.password).toBeUndefined();

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: "new@example.com" },
      include: { buyerProfile: true },
    });
    expect(user.buyerProfile).not.toBeNull();
    expect(await prisma.auditLog.count({ where: { action: "USER_REGISTERED" } })).toBe(1);
    expect(await prisma.emailQueue.count({ where: { to: "new@example.com" } })).toBe(1);
  });

  it("registers a supplier with a unique store slug", async () => {
    for (const email of ["a@x.com", "b@x.com"]) {
      const res = await api().post("/api/v1/auth/register").send({
        email,
        password: "hunter22A",
        name: "Sup",
        role: "SUPPLIER",
        storeName: "Same Store",
      });
      expect(res.status).toBe(201);
    }
    const slugs = (await prisma.supplierProfile.findMany()).map((p) => p.storeSlug).sort();
    expect(slugs).toEqual(["same-store", "same-store-2"]);
  });

  it("refuses to register an admin", async () => {
    const res = await api().post("/api/v1/auth/register").send({
      email: "evil@x.com",
      password: "hunter22A",
      name: "Evil",
      role: "ADMIN",
    });
    expect(res.status).toBe(400);
  });

  it("rejects duplicate emails with 409", async () => {
    const body = { email: "dup@x.com", password: "hunter22A", name: "D", role: "BUYER" };
    await api().post("/api/v1/auth/register").send(body).expect(201);
    const res = await api().post("/api/v1/auth/register").send(body);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("CONFLICT");
  });

  it("validates password strength", async () => {
    const res = await api().post("/api/v1/auth/register").send({
      email: "weak@x.com",
      password: "short",
      name: "W",
      role: "BUYER",
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
  });

  it("logs in, returns the user on /me, and rejects bad passwords", async () => {
    const user = await createUser("SUPPLIER");
    const login = await api()
      .post("/api/v1/auth/login")
      .send({ email: user.email, password: PASSWORD });
    expect(login.status).toBe(200);

    const me = await api()
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.supplierProfile.storeName).toEqual(expect.any(String));

    const bad = await api()
      .post("/api/v1/auth/login")
      .send({ email: user.email, password: "wrongpass1" });
    expect(bad.status).toBe(401);

    const unknown = await api()
      .post("/api/v1/auth/login")
      .send({ email: "nobody@x.com", password: "wrongpass1" });
    expect(unknown.status).toBe(401);
  });

  it("blocks suspended accounts at login and on existing tokens", async () => {
    const user = await createUser("BUYER");
    await prisma.user.update({ where: { id: user.id }, data: { suspended: true } });
    const login = await api()
      .post("/api/v1/auth/login")
      .send({ email: user.email, password: PASSWORD });
    expect(login.status).toBe(403);
    expect(login.body.code).toBe("SUSPENDED_ACCOUNT");

    const me = await api().get("/api/v1/auth/me").set(user.auth);
    expect(me.status).toBe(403);
  });

  it("rejects missing and garbage tokens", async () => {
    expect((await api().get("/api/v1/auth/me")).status).toBe(401);
    expect(
      (await api().get("/api/v1/auth/me").set("Authorization", "Bearer nope")).status,
    ).toBe(401);
  });

  it("returns 400 (not 500) for malformed JSON", async () => {
    const res = await api()
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
  });
});

describe("health", () => {
  it("reports DB connectivity on both paths", async () => {
    for (const path of ["/health", "/api/v1/health"]) {
      const res = await api().get(path);
      expect(res.status).toBe(200);
      expect(res.body.dbConnected).toBe(true);
    }
  });
});

describe("login rate limiting", () => {
  it("only counts failed attempts", async () => {
    // Fresh app so the limiter starts from zero, with a low limit.
    vi.resetModules();
    process.env.RATE_LIMIT_AUTH_MAX = "3";
    const { createApp } = await import("../src/app.js");
    const request = (await import("supertest")).default;
    const limited = createApp();
    const user = await createUser("BUYER");
    for (let i = 0; i < 5; i += 1) {
      const ok = await request(limited).post("/api/v1/auth/login").send({ email: user.email, password: PASSWORD });
      expect(ok.status).toBe(200);
    }
    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const bad = await request(limited).post("/api/v1/auth/login").send({ email: user.email, password: "wrongpass1" });
      statuses.push(bad.status);
    }
    expect(statuses).toEqual([401, 401, 401, 429]);
    process.env.RATE_LIMIT_AUTH_MAX = "10000";
    const { prisma: isolated } = await import("../src/config/prisma.js");
    await isolated.$disconnect();
  });
});
