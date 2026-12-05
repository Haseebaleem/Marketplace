import type { RequestHandler } from "express";
import { orderListQuerySchema } from "@marketplace/shared";
import { extractIp } from "../services/audit.service.js";
import * as orders from "../services/order.service.js";
import { currentUser, param } from "../utils/http.js";

/** Buyer-facing order endpoints. */
export const checkout: RequestHandler = async (req, res) => {
  const order = await orders.checkout(currentUser(req).id, req.body, extractIp(req));
  res.status(201).json({ order });
};

export const listOrders: RequestHandler = async (req, res) => {
  const query = orderListQuerySchema.parse(req.query);
  res.json(await orders.listBuyerOrders(currentUser(req).id, query));
};

export const getOrder: RequestHandler = async (req, res) => {
  res.json({ order: await orders.getOrderForBuyer(currentUser(req).id, param(req, "id")) });
};

export const payOrder: RequestHandler = async (req, res) => {
  const order = await orders.payOrder(currentUser(req), param(req, "id"), req.body, extractIp(req));
  res.json({ order });
};

export const cancelOrder: RequestHandler = async (req, res) => {
  const order = await orders.cancelOrderByBuyer(
    currentUser(req),
    param(req, "id"),
    req.body.notes,
    extractIp(req),
  );
  res.json({ order });
};

export const confirmDelivery: RequestHandler = async (req, res) => {
  const order = await orders.confirmDelivery(currentUser(req), param(req, "id"), extractIp(req));
  res.json({ order });
};
