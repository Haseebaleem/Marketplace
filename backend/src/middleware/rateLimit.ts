import { timingSafeEqual } from "node:crypto";
import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { env } from "../config/env.js";

const baseAuthLimiter = (options: { skipSuccessfulRequests?: boolean } = {}) =>
  rateLimit({
    ...options,
    windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
    limit: env.RATE_LIMIT_AUTH_MAX,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: "Too many attempts. Please wait before trying again.",
      code: "RATE_LIMIT_EXCEEDED",
    },
  });

// Separate instances → independent counters per route so a flood on
// /register cannot lock out legitimate /login traffic.
export const registerRateLimiter = baseAuthLimiter();
// Login only counts failed attempts: it exists to stop password guessing,
// and a user who signs in and out a few times must not get locked out.
export const loginRateLimiter = baseAuthLimiter({ skipSuccessfulRequests: true });

// Checkout + payment: generous for humans, stops scripted card testing.
export const checkoutRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.RATE_LIMIT_CHECKOUT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  // Per account; IPv6 addresses are grouped by /56 so one client cannot rotate addresses.
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? "0.0.0.0"),
  message: {
    error: "Too many checkout attempts. Please wait a minute and try again.",
    code: "RATE_LIMIT_EXCEEDED",
  },
});

// Password reset requests and token attempts: stops email bombing and token guessing.
export const passwordResetRateLimiter = baseAuthLimiter();

// Change password: per account, so a stolen session can't brute-force the current password.
export const changePasswordRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
  limit: env.RATE_LIMIT_AUTH_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? "0.0.0.0"),
  message: { error: "Too many attempts. Please wait before trying again.", code: "RATE_LIMIT_EXCEEDED" },
});

/**
 * Whole-API ceiling per IP: absorbs scripted floods before they reach the
 * database. Generous for people; skipped in the test suite.
 */
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const internalKey = env.INTERNAL_API_KEY ? Buffer.from(env.INTERNAL_API_KEY) : null;

/**
 * Server-side renders of the storefront all come from the Next.js server's
 * IP; counting them per IP would throttle every visitor together. The web
 * server proves itself with INTERNAL_API_KEY; without one, local requests
 * are trusted outside production.
 */
const isWebServer = (req: Request) => {
  const sent = req.get("x-internal-key");
  if (internalKey && sent) {
    const got = Buffer.from(sent);
    return got.length === internalKey.length && timingSafeEqual(got, internalKey);
  }
  return !internalKey && env.NODE_ENV !== "production" && LOOPBACK.has(req.socket.remoteAddress ?? "");
};

export const apiRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.RATE_LIMIT_API_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => env.NODE_ENV === "test" || isWebServer(req),
  message: { error: "Too many requests. Please slow down.", code: "RATE_LIMIT_EXCEEDED" },
});

const hourlyLimiter = (limit: number, error: string) =>
  rateLimit({
    windowMs: 60 * 60_000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => env.NODE_ENV === "test",
    message: { error, code: "RATE_LIMIT_EXCEEDED" },
  });

/** Contact form: a person writes a handful of messages, a spam script writes thousands. */
export const contactRateLimiter = hourlyLimiter(5, "You've sent several messages already. Please try again later.");

/** Public order lookup: stops guessing order numbers against an email. */
export const trackOrderRateLimiter = hourlyLimiter(30, "Too many tracking lookups. Please try again later.");

/** Each Nafath request pushes to someone's phone: keep them rare per IP. */
export const nafathRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: { error: "Too many Nafath requests. Please wait a few minutes.", code: "RATE_LIMIT_EXCEEDED" },
});

/** Polling runs every couple of seconds while the user approves on their phone. */
export const nafathPollRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: { error: "Too many requests. Please wait a moment.", code: "RATE_LIMIT_EXCEEDED" },
});

/** Gateway callbacks: generous, but not a free-for-all. */
export const paymentCallbackRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: { error: "Too many requests", code: "RATE_LIMIT_EXCEEDED" },
});
