import type { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env.js";
import { getRedis, markDown } from "../config/redis.js";

/**
 * Response cache for the public catalogue (products, stores, categories,
 * reviews): data that is the same for every visitor.
 *
 * Keys carry a catalogue version. Any successful change that can affect the
 * catalogue (see `invalidateCatalogOnWrite`) bumps the version, so every
 * cached page is replaced at once instead of tracking which keys a change
 * touched. TTLs are only a safety net.
 *
 * Stored in Redis when REDIS_URL is set and reachable, otherwise in a small
 * in-process cache, which is enough for a single API instance.
 */

const VERSION_KEY = "catalog:version";
const PREFIX = "catalog:v";

// ---- in-process fallback ------------------------------------------------------
const MAX_LOCAL_ENTRIES = 500;
const local = new Map<string, { body: string; expires: number }>();
let localVersion = 0;

const localGet = (key: string) => {
  const hit = local.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    local.delete(key);
    return null;
  }
  // Re-insert so the Map's order works as an LRU.
  local.delete(key);
  local.set(key, hit);
  return hit.body;
};
const localSet = (key: string, body: string, ttlSeconds: number) => {
  if (local.size >= MAX_LOCAL_ENTRIES) local.delete(local.keys().next().value!);
  local.set(key, { body, expires: Date.now() + ttlSeconds * 1000 });
};

// ---- version --------------------------------------------------------------------
/** Drop every cached catalogue response. */
export const invalidateCatalog = async () => {
  localVersion += 1;
  local.clear();
  const r = getRedis();
  if (!r) return;
  try {
    await r.incr(VERSION_KEY);
  } catch (err) {
    markDown(err);
  }
};

export const cacheEnabled = () => env.CACHE_ENABLED;

/**
 * Express middleware: serve a cached JSON body when there is one, otherwise
 * run the handler and store a 200 response for `ttlSeconds`.
 */
export const cached = (ttlSeconds: number): RequestHandler => async (req: Request, res: Response, next: NextFunction) => {
  if (!cacheEnabled() || req.method !== "GET") return next();

  // Pick the store once per request: the version, the lookup and the write
  // must all use the same one, even if Redis connects or drops meanwhile.
  let r = getRedis();
  let version = `local${localVersion}`;
  if (r) {
    try {
      version = (await r.get(VERSION_KEY)) ?? "0";
    } catch (err) {
      markDown(err);
      r = null;
    }
  }
  const key = `${PREFIX}${version}:${req.originalUrl}`;

  let body: string | null = null;
  if (r) {
    try {
      body = await r.get(key);
    } catch (err) {
      markDown(err);
    }
  } else {
    body = localGet(key);
  }
  if (body !== null) {
    res.setHeader("X-Cache", "HIT");
    res.type("application/json").send(body);
    return;
  }

  res.setHeader("X-Cache", "MISS");
  const json = res.json.bind(res);
  res.json = (payload: unknown) => {
    if (res.statusCode === 200) {
      const serialized = JSON.stringify(payload);
      if (r) r.set(key, serialized, "EX", ttlSeconds).catch(markDown);
      else localSet(key, serialized, ttlSeconds);
    }
    return json(payload);
  };
  next();
};

/** Requests that never change what the public catalogue shows. */
const NO_CATALOG_EFFECT = /^\/(auth|cart|wishlist|contact|track-order|admin\/messages)(\/|$)/;

/**
 * Bumps the catalogue version after every successful write that may change
 * it: products, stock (checkout, cancel, refund, expiry), reviews, stores,
 * categories, suspensions. The bump is issued before the response is
 * flushed, so the client's next read already misses the old entries.
 */
export const invalidateCatalogOnWrite: RequestHandler = (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS" || NO_CATALOG_EFFECT.test(req.path)) return next();
  const end = res.end.bind(res) as (...args: unknown[]) => Response;
  res.end = ((...args: unknown[]) => {
    if (res.statusCode < 400) void invalidateCatalog();
    return end(...args);
  }) as Response["end"];
  next();
};
