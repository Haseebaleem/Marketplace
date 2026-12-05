import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { invalidateCatalog } from "../utils/cache.js";
import { expirePendingOrders, reconcilePendingPayments } from "../services/order.service.js";
import { processEmailQueue } from "./emailQueue.js";

interface Job {
  name: string;
  intervalMs: number;
  run: () => Promise<unknown>;
}

const timers: NodeJS.Timeout[] = [];

/**
 * Minimal in-process scheduler. Each job runs on a fixed interval with an
 * overlap guard: if a run is still going when the next tick fires, the tick
 * is skipped rather than stacking concurrent runs. Jobs are written to be
 * safe across multiple processes (row locks), so running several API
 * instances is fine.
 */
const schedule = (job: Job) => {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    const started = Date.now();
    try {
      const result = await job.run();
      logger.debug(`job ${job.name} finished`, { ms: Date.now() - started, result });
    } catch (err) {
      logger.error(`job ${job.name} failed`, {
        err: err instanceof Error ? err.stack : err,
      });
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), job.intervalMs);
  timer.unref();
  timers.push(timer);
  // First run shortly after boot instead of waiting a full interval.
  setTimeout(() => void tick(), 2_000).unref();
};

export const JOBS: Job[] = [
  {
    name: "email-queue",
    intervalMs: env.EMAIL_JOB_INTERVAL_MS,
    run: async () => {
      const r = await processEmailQueue();
      if (r.sent || r.failed) logger.info("Email queue processed", r);
      return r;
    },
  },
  {
    name: "order-expiry",
    intervalMs: env.ORDER_EXPIRY_JOB_INTERVAL_MS,
    run: async () => {
      // Payments first: an order paid by a buyer who closed the tab must not expire.
      await reconcilePendingPayments();
      const n = await expirePendingOrders();
      if (n > 0) {
        logger.info(`Expired ${n} unpaid order(s)`);
        // Released stock shows on product pages again.
        await invalidateCatalog();
      }
      return n;
    },
  },
];

/**
 * Runs every job once, one after the other. Used where nothing can keep a
 * timer running (serverless): Vercel Cron and the scheduled GitHub workflow
 * call GET /api/v1/internal/jobs.
 */
export const runAllJobs = async () => {
  const results: Record<string, { ok: boolean; ms: number; result?: unknown; error?: string }> = {};
  for (const job of JOBS) {
    const started = Date.now();
    try {
      const result = await job.run();
      results[job.name] = { ok: true, ms: Date.now() - started, result };
    } catch (err) {
      logger.error(`job ${job.name} failed`, { err: err instanceof Error ? err.stack : err });
      results[job.name] = { ok: false, ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) };
    }
  }
  return results;
};

export const startJobs = () => {
  for (const job of JOBS) schedule(job);
  logger.info(`Background jobs started: ${JOBS.map((j) => j.name).join(", ")}`);
};

export const stopJobs = () => {
  while (timers.length > 0) clearInterval(timers.pop()!);
};
