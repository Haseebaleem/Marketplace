import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { runAllJobs } from "../jobs/scheduler.js";
import { NotFoundError, UnauthorizedError } from "../utils/errors.js";

const matches = (sent: string, secret: string) => {
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * GET /api/v1/internal/jobs — runs the background jobs once (email queue,
 * payment reconciliation, order expiry). Called by Vercel Cron, which sends
 * `Authorization: Bearer $CRON_SECRET`. Disabled when CRON_SECRET is unset.
 */
export const runJobs: RequestHandler = async (req, res) => {
  if (!env.CRON_SECRET) throw new NotFoundError("Not found");
  const sent = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!matches(sent, env.CRON_SECRET)) throw new UnauthorizedError("Invalid cron secret");
  res.json({ ok: true, jobs: await runAllJobs() });
};
