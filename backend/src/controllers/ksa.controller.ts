import type { RequestHandler } from "express";
import { localeSchema, SAR_PER_USD, VAT_RATE, type PublicConfig } from "@marketplace/shared";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { extractIp } from "../services/audit.service.js";
import * as authService from "../services/auth.service.js";
import * as nafath from "../services/nafath.service.js";
import * as orders from "../services/order.service.js";
import { currentUser, param } from "../utils/http.js";

/** How this deployment takes payments and verifies identity. */
export const publicConfig: RequestHandler = (_req, res) => {
  const config: PublicConfig = {
    paymentProvider: env.PAYMENT_PROVIDER,
    nafathMode: env.NAFATH_MODE,
    baseCurrency: "SAR",
    vatRate: VAT_RATE,
    sarPerUsd: SAR_PER_USD,
  };
  res.set("Cache-Control", "public, max-age=300").json(config);
};

export const updatePreferences: RequestHandler = async (req, res) => {
  res.json({ user: await authService.updatePreferences(currentUser(req).id, req.body) });
};

// ── Nafath ───────────────────────────────────────────────────────────────

export const startNafath: RequestHandler = async (req, res) => {
  const request = await nafath.startRequest(req.body, req.user ?? null, extractIp(req));
  res.status(201).json({ request });
};

export const pollNafath: RequestHandler = async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await nafath.pollRequest(param(req, "id"), req.user ?? null, extractIp(req)));
};

export const sandboxNafath: RequestHandler = async (req, res) => {
  res.json({ request: await nafath.sandboxDecide(param(req, "id"), req.body.approve, req.body.random) });
};

// ── Payments ─────────────────────────────────────────────────────────────

export const startPayment: RequestHandler = async (req, res) => {
  const parsed = localeSchema.safeParse(req.body?.locale);
  const session = await orders.startOnlinePayment(
    currentUser(req),
    param(req, "id"),
    parsed.success ? parsed.data : "ar",
    extractIp(req),
  );
  res.status(201).json(session);
};

export const verifyPayment: RequestHandler = async (req, res) => {
  res.json({ order: await orders.verifyOnlinePayment(currentUser(req), param(req, "id"), extractIp(req)) });
};

/**
 * Moyasar posts the invoice (or payment) here. The body is only used to
 * find which checkout to re-check; the answer always comes from Moyasar.
 */
export const moyasarCallback: RequestHandler = async (req, res) => {
  const body = (req.body ?? {}) as { id?: unknown; invoice_id?: unknown; data?: { id?: unknown; invoice_id?: unknown } };
  const candidates = [body.invoice_id, body.id, body.data?.invoice_id, body.data?.id].filter(
    (v): v is string => typeof v === "string" && /^[\w-]{8,64}$/.test(v),
  );
  try {
    for (const id of candidates) {
      // eslint-disable-next-line no-await-in-loop -- at most a couple of ids
      if (await orders.handleGatewayCallback(id, extractIp(req))) break;
    }
  } catch (err) {
    // The background job and the buyer's return will retry; tell Moyasar to as well.
    logger.error("Payment callback failed", { err: err instanceof Error ? err.message : err });
    res.status(503).json({ received: false });
    return;
  }
  res.json({ received: true });
};
