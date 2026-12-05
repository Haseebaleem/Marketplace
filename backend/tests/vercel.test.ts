import sharp from "sharp";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Vercel Blob is mocked: these tests check what we send, not the service.
const blob = vi.hoisted(() => ({ put: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", () => blob);

const { env } = await import("../src/config/env.js");
const { PRODUCTS_DIR, deleteImageFiles, processImage } = await import("../src/utils/images.js");
const { api, prisma, resetDb } = await import("./helpers.js");

const setCronSecret = (value: string | undefined) => {
  (env as { CRON_SECRET?: string }).CRON_SECRET = value;
};

afterAll(async () => {
  setCronSecret(undefined);
  await prisma.$disconnect();
});

describe("GET /api/v1/internal/jobs", () => {
  beforeEach(async () => {
    await resetDb();
  });
  afterEach(() => setCronSecret(undefined));

  it("is disabled without CRON_SECRET", async () => {
    expect((await api().get("/api/v1/internal/jobs")).status).toBe(404);
  });

  it("needs the secret as a Bearer token", async () => {
    setCronSecret("cron-secret-for-tests-0123456789");
    expect((await api().get("/api/v1/internal/jobs")).status).toBe(401);
    expect((await api().get("/api/v1/internal/jobs").set("Authorization", "Bearer wrong-secret-0123456789xx")).status).toBe(401);
  });

  it("runs every job once and reports each", async () => {
    setCronSecret("cron-secret-for-tests-0123456789");
    const res = await api().get("/api/v1/internal/jobs").set("Authorization", "Bearer cron-secret-for-tests-0123456789");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.jobs["email-queue"]).toMatchObject({ ok: true });
    expect(res.body.jobs["order-expiry"]).toMatchObject({ ok: true, result: 0 });
  });
});

describe("image storage on Vercel Blob", () => {
  const png = () => sharp({ create: { width: 900, height: 600, channels: 3, background: "#3a7" } }).png().toBuffer();

  beforeEach(() => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    blob.put.mockReset().mockResolvedValue({});
    blob.del.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
  });

  it("uploads the image and its thumbnail under uploads/ with stable names", async () => {
    const { url, thumbUrl } = await processImage({ buffer: await png(), outputDir: PRODUCTS_DIR, maxWidth: 400, generateThumbnail: true });
    expect(url).toMatch(/^\/uploads\/products\/[0-9a-f-]{36}\.webp$/);
    expect(thumbUrl).toBe(url.replace(".webp", "-thumb.webp"));

    expect(blob.put).toHaveBeenCalledTimes(2);
    const [path, body, options] = blob.put.mock.calls[0]!;
    expect(path).toBe(url.slice(1));
    expect(options).toMatchObject({ access: "public", contentType: "image/webp", addRandomSuffix: false });
    const meta = await sharp(body as Buffer).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 400 });
    expect(blob.put.mock.calls[1]?.[0]).toBe(thumbUrl!.slice(1));
  });

  it("deletes the image and its thumbnail", async () => {
    await deleteImageFiles("/uploads/products/abc.webp");
    expect(blob.del.mock.calls.map((c) => c[0])).toEqual(["uploads/products/abc.webp", "uploads/products/abc-thumb.webp"]);
  });

  it("refuses paths outside the uploads folder", async () => {
    await expect(deleteImageFiles("/uploads/../secrets.webp")).rejects.toThrow(/outside the uploads/);
    expect(blob.del).not.toHaveBeenCalled();
  });

  it("still rejects files that aren't images", async () => {
    await expect(processImage({ buffer: Buffer.from("not an image"), outputDir: PRODUCTS_DIR, maxWidth: 400 })).rejects.toThrow(/not a valid image/);
    expect(blob.put).not.toHaveBeenCalled();
  });
});
