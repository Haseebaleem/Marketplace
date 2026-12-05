import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

/**
 * Shared Redis client (response cache).
 *
 * Redis is optional: when REDIS_URL is empty or the server can't be reached,
 * `getRedis()` returns null and callers fall back (an in-process cache). After
 * a failure we skip Redis for 30 s so a missing server never slows requests.
 */
const RETRY_AFTER_MS = 30_000;
let client: Redis | null = null;
let downUntil = 0;

export const getRedis = (): Redis | null => {
  if (!env.REDIS_URL || Date.now() < downUntil) return null;
  if (!client) {
    client = new Redis(env.REDIS_URL, {
      connectTimeout: 500,
      commandTimeout: 1000,
      maxRetriesPerRequest: 1,
      // Fail fast instead of queueing commands while disconnected.
      enableOfflineQueue: false,
      lazyConnect: false,
      // Several projects can share one Redis: namespace every key.
      keyPrefix: "marketplace:",
    });
    client.on("error", (err) => markDown(err));
  }
  // Not connected yet (or reconnecting): use the fallback for this request.
  return client.status === "ready" ? client : null;
};

/** Call after a Redis error: skip Redis for a while. */
export const markDown = (err?: unknown) => {
  if (Date.now() >= downUntil) {
    logger.warn(`Redis unavailable, using the in-process cache for ${RETRY_AFTER_MS / 1000}s`, {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  downUntil = Date.now() + RETRY_AFTER_MS;
};

/** Connect at startup (waits up to 1 s) so the first requests use Redis. */
export const connectRedis = async () => {
  getRedis(); // creates the client when REDIS_URL is set
  const c = client;
  if (!c || c.status === "ready") return;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      c.off("ready", done);
      resolve();
    };
    const timer = setTimeout(done, 1000);
    c.once("ready", done);
  });
  if (getRedis()) logger.info("Redis connected");
};

export const closeRedis = async () => {
  if (!client) return;
  const c = client;
  client = null;
  await c.quit().catch(() => c.disconnect());
};

/** Small summary for /health. */
export const redisStatus = async (): Promise<{ enabled: boolean; ok: boolean; latencyMs?: number }> => {
  if (!env.REDIS_URL) return { enabled: false, ok: false };
  const r = getRedis();
  if (!r) return { enabled: true, ok: false };
  try {
    const t0 = performance.now();
    await r.ping();
    return { enabled: true, ok: true, latencyMs: Math.round((performance.now() - t0) * 100) / 100 };
  } catch (err) {
    markDown(err);
    return { enabled: true, ok: false };
  }
};
