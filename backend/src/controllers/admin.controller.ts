import type { RequestHandler } from "express";
import {
  adminProductListQuerySchema,
  adminUserListQuerySchema,
  auditLogQuerySchema,
  orderListQuerySchema,
} from "@marketplace/shared";
import { z } from "zod";
import * as admin from "../services/admin.service.js";
import { createAuditLog, extractIp } from "../services/audit.service.js";
import { accountStatusEmail, enqueueEmail } from "../services/email.service.js";
import * as orders from "../services/order.service.js";
import * as productService from "../services/product.service.js";
import { NotFoundError } from "../utils/errors.js";
import { currentUser, param } from "../utils/http.js";
import { deleteImageFiles } from "../utils/images.js";

export const dashboard: RequestHandler = async (_req, res) => {
  res.json(await admin.getAdminDashboard());
};

// ── Users ────────────────────────────────────────────────────────────────

export const listUsers: RequestHandler = async (req, res) => {
  res.json(await admin.listUsers(adminUserListQuerySchema.parse(req.query)));
};

export const setSuspension: RequestHandler = async (req, res) => {
  const actor = currentUser(req);
  const { user, changed } = await admin.setUserSuspended(actor.id, param(req, "id"), req.body.suspended);
  if (changed) {
    await createAuditLog({
      userId: actor.id,
      action: user.suspended ? "USER_SUSPENDED" : "USER_UNSUSPENDED",
      entityType: "User",
      entityId: user.id,
      metadata: { email: user.email, ...(req.body.reason ? { reason: req.body.reason } : {}) },
      ipAddress: extractIp(req),
    });
    await enqueueEmail({
      to: user.email,
      ...accountStatusEmail(user.name, user.suspended, req.body.reason, user.locale),
    });
  }
  res.json({ user: { id: user.id, email: user.email, suspended: user.suspended }, changed });
};

// ── Products (moderation) ────────────────────────────────────────────────

export const listProducts: RequestHandler = async (req, res) => {
  res.json(await admin.listProductsForAdmin(adminProductListQuerySchema.parse(req.query)));
};

export const flagProduct: RequestHandler = async (req, res) => {
  const product = await admin.setProductFlag(param(req, "id"), true, req.body.reason);
  await createAuditLog({
    userId: currentUser(req).id,
    action: "PRODUCT_FLAGGED",
    entityType: "Product",
    entityId: product.id,
    metadata: { name: product.name, reason: req.body.reason },
    ipAddress: extractIp(req),
  });
  res.json({ product: { id: product.id, flagged: product.flagged, flagReason: product.flagReason } });
};

export const unflagProduct: RequestHandler = async (req, res) => {
  const product = await admin.setProductFlag(param(req, "id"), false, null);
  await createAuditLog({
    userId: currentUser(req).id,
    action: "PRODUCT_UNFLAGGED",
    entityType: "Product",
    entityId: product.id,
    metadata: { name: product.name },
    ipAddress: extractIp(req),
  });
  res.json({ product: { id: product.id, flagged: product.flagged, flagReason: null } });
};

export const removeProductSchema = z.object({ reason: z.string().trim().max(500).optional() });

/** Removes a listing: hard delete if it was never ordered, otherwise delist + flag. */
export const removeProduct: RequestHandler = async (req, res) => {
  const productId = param(req, "id");
  const reason: string | undefined = req.body?.reason;
  const existing = await productService.getProductOrNull(productId);
  if (!existing) throw new NotFoundError("Product not found");

  let mode: "soft" | "hard";
  if (await productService.productHasOrders(productId)) {
    await productService.deleteProductSoft(productId);
    await admin.setProductFlag(productId, true, reason ?? "Removed by admin");
    mode = "soft";
  } else {
    const urls = await productService.deleteProductHard(productId);
    await Promise.allSettled(urls.map((u) => deleteImageFiles(u)));
    mode = "hard";
  }
  await createAuditLog({
    userId: currentUser(req).id,
    action: "PRODUCT_REMOVED",
    entityType: "Product",
    entityId: productId,
    metadata: { name: existing.name, mode, ...(reason ? { reason } : {}) },
    ipAddress: extractIp(req),
  });
  res.json({ deleted: true, mode });
};

// ── Orders ───────────────────────────────────────────────────────────────

const adminOrderQuerySchema = orderListQuerySchema.extend({
  search: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(120).optional()),
});

export const listOrders: RequestHandler = async (req, res) => {
  res.json(await orders.listAllOrders(adminOrderQuerySchema.parse(req.query)));
};

export const getOrder: RequestHandler = async (req, res) => {
  res.json({ order: await orders.getOrderForAdmin(param(req, "id")) });
};

export const changeOrderStatus: RequestHandler = async (req, res) => {
  const order = await orders.adminChangeStatus(
    currentUser(req),
    param(req, "id"),
    req.body.status,
    req.body.notes,
    extractIp(req),
  );
  res.json({ order });
};

export const refundOrder: RequestHandler = async (req, res) => {
  const order = await orders.refundOrder(currentUser(req), param(req, "id"), req.body.notes, extractIp(req));
  res.json({ order });
};

/** One store's part of the order. */
export const changeSubOrderStatus: RequestHandler = async (req, res) => {
  const order = await orders.adminChangeSubOrderStatus(
    currentUser(req),
    param(req, "id"),
    param(req, "subOrderId"),
    req.body.status,
    req.body.notes,
    extractIp(req),
  );
  res.json({ order });
};

export const refundSubOrder: RequestHandler = async (req, res) => {
  const order = await orders.adminChangeSubOrderStatus(
    currentUser(req),
    param(req, "id"),
    param(req, "subOrderId"),
    "REFUNDED",
    req.body.notes ?? "Refunded by admin; stock restored",
    extractIp(req),
  );
  res.json({ order });
};

// ── Categories ───────────────────────────────────────────────────────────

export const listCategories: RequestHandler = async (_req, res) => {
  res.json({ categories: await admin.listCategoriesForAdmin() });
};

export const createCategory: RequestHandler = async (req, res) => {
  const category = await admin.createCategory(req.body);
  await createAuditLog({
    userId: currentUser(req).id,
    action: "CATEGORY_CREATED",
    entityType: "Category",
    entityId: category.id,
    metadata: { name: category.name, parentId: category.parentId },
    ipAddress: extractIp(req),
  });
  res.status(201).json({ category });
};

export const updateCategory: RequestHandler = async (req, res) => {
  const result = await admin.updateCategory(param(req, "id"), req.body);
  if (result.changed.length > 0) {
    await createAuditLog({
      userId: currentUser(req).id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: result.category.id,
      metadata: { changed: result.changed },
      ipAddress: extractIp(req),
    });
  }
  res.json(result);
};

export const deleteCategory: RequestHandler = async (req, res) => {
  const deleted = await admin.deleteCategory(param(req, "id"));
  await createAuditLog({
    userId: currentUser(req).id,
    action: "CATEGORY_DELETED",
    entityType: "Category",
    entityId: deleted.id,
    metadata: { name: deleted.name },
    ipAddress: extractIp(req),
  });
  res.json({ deleted: true });
};

// ── Audit log ────────────────────────────────────────────────────────────

export const listAuditLogs: RequestHandler = async (req, res) => {
  res.json(await admin.listAuditLogs(auditLogQuerySchema.parse(req.query)));
};
