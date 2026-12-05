import type { RequestHandler } from "express";
import {
  MAX_PRODUCT_IMAGES,
  orderListQuerySchema,
  paginationQuerySchema,
} from "@marketplace/shared";
import { createAuditLog, extractIp } from "../services/audit.service.js";
import * as dashboardService from "../services/dashboard.service.js";
import * as orderService from "../services/order.service.js";
import * as productService from "../services/product.service.js";
import * as supplierService from "../services/supplier.service.js";
import { ValidationError } from "../utils/errors.js";
import { currentUser, param } from "../utils/http.js";
import { LOGOS_DIR, PRODUCTS_DIR, deleteImageFiles, processImage } from "../utils/images.js";

const uploadedFiles = (files: unknown): Express.Multer.File[] =>
  Array.isArray(files) ? (files as Express.Multer.File[]) : [];

/**
 * Resizes every upload. libvips releases the JS thread between steps, so the
 * images are processed in parallel across the libuv worker pool.
 */
const processProductImages = async (files: Express.Multer.File[]) => {
  const results = await Promise.all(
    files.map((file) =>
      processImage({
        buffer: file.buffer,
        outputDir: PRODUCTS_DIR,
        maxWidth: 1200,
        generateThumbnail: true,
      }),
    ),
  );
  return results.map((r) => r.url);
};

const removeFiles = (urls: string[]) => Promise.allSettled(urls.map((u) => deleteImageFiles(u)));

// ── Dashboard + store profile ────────────────────────────────────────────

export const dashboard: RequestHandler = async (req, res) => {
  res.json(await dashboardService.getSupplierDashboard(currentUser(req).id));
};

export const getProfile: RequestHandler = async (req, res) => {
  res.json({ profile: await supplierService.getProfile(currentUser(req).id) });
};

export const updateProfile: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const input: supplierService.ProfileUpdateInput = { ...req.body };

  if (req.file) {
    const processed = await processImage({
      buffer: req.file.buffer,
      outputDir: LOGOS_DIR,
      maxWidth: 400,
    });
    input.logoUrl = processed.url;
  }

  const result = await supplierService.updateProfile(user.id, input);

  if (
    result.changed.includes("logoUrl") &&
    result.previousLogoUrl &&
    result.previousLogoUrl !== result.profile.logoUrl
  ) {
    // Non-fatal: the new logo is already saved.
    await deleteImageFiles(result.previousLogoUrl).catch(() => undefined);
  }

  if (result.changed.length > 0) {
    await createAuditLog({
      userId: user.id,
      action: "SUPPLIER_PROFILE_UPDATED",
      entityType: "SupplierProfile",
      entityId: result.profile.id,
      metadata: { changed: result.changed },
      ipAddress: extractIp(req),
    });
  }

  res.json({ profile: result.profile, changed: result.changed });
};

// ── Products ─────────────────────────────────────────────────────────────

export const listProducts: RequestHandler = async (req, res) => {
  const query = paginationQuerySchema.parse(req.query);
  res.json(
    await productService.listSupplierProducts({
      supplierId: currentUser(req).id,
      page: query.page,
      limit: query.limit,
    }),
  );
};

export const getProduct: RequestHandler = async (req, res) => {
  const product = await productService.getSupplierProductById(currentUser(req).id, param(req, "id"));
  res.json({ product });
};

export const createProduct: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const files = uploadedFiles(req.files);
  if (files.length === 0) {
    throw new ValidationError("At least one image is required", [
      { field: "images", message: "At least one image is required" },
    ]);
  }
  if (files.length > MAX_PRODUCT_IMAGES) {
    const message = `At most ${MAX_PRODUCT_IMAGES} images are allowed`;
    throw new ValidationError(message, [{ field: "images", message }]);
  }

  const urls = await processProductImages(files);
  try {
    const created = await productService.createProduct({
      ...req.body,
      supplierId: user.id,
      imageUrls: urls,
    });
    await createAuditLog({
      userId: user.id,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: created.id,
      metadata: { name: created.name, imageCount: created.images.length },
      ipAddress: extractIp(req),
    });
    res.status(201).json({ product: created });
  } catch (err) {
    // Clean up the files we wrote before the database rejected the create.
    await removeFiles(urls);
    throw err;
  }
};

export const updateProduct: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const result = await productService.updateProduct({ ...req.body, productId: param(req, "id") });
  if (result.changed.length > 0) {
    await createAuditLog({
      userId: user.id,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: result.product.id,
      metadata: { changed: result.changed },
      ipAddress: extractIp(req),
    });
  }
  res.json({ product: result.product, changed: result.changed });
};

export const deleteProduct: RequestHandler = async (req, res) => {
  const productId = param(req, "id");
  let mode: "soft" | "hard";
  if (await productService.productHasOrders(productId)) {
    await productService.deleteProductSoft(productId);
    mode = "soft";
  } else {
    await removeFiles(await productService.deleteProductHard(productId));
    mode = "hard";
  }

  await createAuditLog({
    userId: currentUser(req).id,
    action: "PRODUCT_DELETED",
    entityType: "Product",
    entityId: productId,
    metadata: { mode },
    ipAddress: extractIp(req),
  });
  res.json({ deleted: true, mode });
};

export const addImages: RequestHandler = async (req, res) => {
  const productId = param(req, "id");
  const files = uploadedFiles(req.files);
  if (files.length === 0) throw new ValidationError("No images provided");

  const existing = await productService.countImages(productId);
  if (existing + files.length > MAX_PRODUCT_IMAGES) {
    throw new ValidationError(
      `Adding ${files.length} would exceed the ${MAX_PRODUCT_IMAGES}-image limit (already ${existing})`,
    );
  }

  const urls = await processProductImages(files);
  try {
    await productService.addImages(productId, urls);
    await createAuditLog({
      userId: currentUser(req).id,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: productId,
      metadata: { addedImages: urls.length },
      ipAddress: extractIp(req),
    });
    res.status(201).json({ added: urls.map((url) => ({ url })) });
  } catch (err) {
    await removeFiles(urls);
    throw err;
  }
};

export const removeImage: RequestHandler = async (req, res) => {
  const productId = param(req, "id");
  const imageId = param(req, "imageId");
  const url = await productService.removeImage(productId, imageId);
  await deleteImageFiles(url).catch(() => undefined);
  await createAuditLog({
    userId: currentUser(req).id,
    action: "PRODUCT_UPDATED",
    entityType: "Product",
    entityId: productId,
    metadata: { removedImage: imageId },
    ipAddress: extractIp(req),
  });
  res.json({ removed: true });
};

// ── Orders (each supplier sees and ships only their own lines) ──────────

export const listOrders: RequestHandler = async (req, res) => {
  const query = orderListQuerySchema.parse(req.query);
  res.json(await orderService.listSupplierOrders(currentUser(req).id, query));
};

export const getOrder: RequestHandler = async (req, res) => {
  res.json({ order: await orderService.getOrderForSupplier(currentUser(req).id, param(req, "id")) });
};

export const shipOrder: RequestHandler = async (req, res) => {
  const order = await orderService.shipSupplierItems(
    currentUser(req),
    param(req, "id"),
    req.body.trackingNumber,
    extractIp(req),
  );
  res.json({ order });
};

export const processOrder: RequestHandler = async (req, res) => {
  const order = await orderService.startSupplierProcessing(currentUser(req), param(req, "id"), extractIp(req));
  res.json({ order });
};

/** The seller can't fulfil their part: it is cancelled and the buyer refunded. */
export const cancelOrder: RequestHandler = async (req, res) => {
  const order = await orderService.cancelSupplierItems(currentUser(req), param(req, "id"), req.body.reason, extractIp(req));
  res.json({ order });
};
