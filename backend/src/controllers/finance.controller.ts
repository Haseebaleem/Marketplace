import type { RequestHandler } from "express";
import { z } from "zod";
import { paginationQuerySchema } from "@marketplace/shared";
import { extractIp } from "../services/audit.service.js";
import * as invoiceService from "../services/invoice.service.js";
import * as payoutService from "../services/payout.service.js";
import { currentUser, param } from "../utils/http.js";

// ── Payouts ──────────────────────────────────────────────────────────────

export const payoutBalances: RequestHandler = async (_req, res) => {
  res.json(await payoutService.listBalances());
};

export const recordPayout: RequestHandler = async (req, res) => {
  const payout = await payoutService.recordPayout(currentUser(req).id, req.body, extractIp(req));
  res.status(201).json({ payout });
};

const payoutListQuerySchema = paginationQuerySchema.extend({ supplierId: z.uuid().optional() });

export const listPayouts: RequestHandler = async (req, res) => {
  res.json(await payoutService.listPayouts(payoutListQuerySchema.parse(req.query)));
};

export const getPayout: RequestHandler = async (req, res) => {
  res.json({ payout: await payoutService.getPayout(param(req, "id")) });
};

export const supplierPayouts: RequestHandler = async (req, res) => {
  res.json(await payoutService.getSupplierPayouts(currentUser(req).id));
};

export const supplierPayout: RequestHandler = async (req, res) => {
  res.json({ payout: await payoutService.getPayout(param(req, "id"), currentUser(req).id) });
};

// ── Invoices ─────────────────────────────────────────────────────────────

export const buyerOrderInvoices: RequestHandler = async (req, res) => {
  res.json({ invoices: await invoiceService.listOrderInvoicesForBuyer(currentUser(req).id, param(req, "id")) });
};

export const buyerInvoice: RequestHandler = async (req, res) => {
  res.json({ invoice: await invoiceService.getInvoiceForBuyer(currentUser(req).id, param(req, "invoiceId")) });
};

const invoiceListQuerySchema = paginationQuerySchema.extend({
  type: z.enum(["INVOICE", "CREDIT_NOTE"]).optional(),
  search: z.string().trim().max(100).optional(),
});

export const listInvoices: RequestHandler = async (req, res) => {
  res.json(await invoiceService.listInvoices(invoiceListQuerySchema.parse(req.query)));
};

export const getInvoice: RequestHandler = async (req, res) => {
  res.json({ invoice: await invoiceService.getInvoice(param(req, "id")) });
};

/** The UBL 2.1 XML as a download. */
export const invoiceXml: RequestHandler = async (req, res) => {
  const { number, xml } = await invoiceService.getInvoiceXml(param(req, "id"));
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${number}.xml"`);
  res.send(xml);
};

export const backfillInvoices: RequestHandler = async (_req, res) => {
  await invoiceService.backfillInvoices();
  res.json({ ok: true });
};
