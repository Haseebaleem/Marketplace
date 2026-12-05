import type { RequestHandler } from "express";
import {
  adminReviewListQuerySchema,
  contactListQuerySchema,
  reviewListQuerySchema,
  storeListQuerySchema,
} from "@marketplace/shared";
import { createAuditLog, extractIp } from "../services/audit.service.js";
import * as catalog from "../services/catalog.service.js";
import * as engagement from "../services/engagement.service.js";
import * as reviews from "../services/review.service.js";
import { currentUser, param } from "../utils/http.js";

// ── Public ───────────────────────────────────────────────────────────────

export const listStores: RequestHandler = async (req, res) => {
  res.json(await catalog.listPublicStores(storeListQuerySchema.parse(req.query)));
};

export const productReviews: RequestHandler = async (req, res) => {
  res.json(await reviews.listProductReviews(param(req, "slug"), reviewListQuerySchema.parse(req.query)));
};

export const boughtTogether: RequestHandler = async (req, res) => {
  const product = await catalog.getPublicProductBySlug(param(req, "slug"));
  res.json({ products: await catalog.boughtTogether(product.id) });
};

export const featuredReviews: RequestHandler = async (_req, res) => {
  res.json({ reviews: await reviews.featuredReviews() });
};

export const contact: RequestHandler = async (req, res) => {
  const userId = req.user?.id ?? null;
  const message = await engagement.createContactMessage(req.body, userId, extractIp(req));
  await createAuditLog({
    userId,
    action: "CONTACT_MESSAGE_RECEIVED",
    entityType: "ContactMessage",
    entityId: message.id,
    metadata: { subject: req.body.subject },
    ipAddress: extractIp(req),
  });
  res.status(201).json({ ok: true, message: "Thanks, we've got your message and will reply by email." });
};

export const trackOrder: RequestHandler = async (req, res) => {
  res.json({ order: await engagement.trackOrder(req.body) });
};

// ── Buyer: reviews ───────────────────────────────────────────────────────

export const myReviewables: RequestHandler = async (req, res) => {
  res.json({ purchases: await reviews.listReviewablePurchases(currentUser(req).id) });
};

export const reviewEligibility: RequestHandler = async (req, res) => {
  res.json(await reviews.reviewEligibility(currentUser(req).id, param(req, "productId")));
};

export const saveReview: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const { review, created } = await reviews.upsertReview(user.id, req.body);
  await createAuditLog({
    userId: user.id,
    action: created ? "REVIEW_CREATED" : "REVIEW_UPDATED",
    entityType: "Review",
    entityId: review.id,
    metadata: { productId: req.body.productId, rating: review.rating },
    ipAddress: extractIp(req),
  });
  res.status(created ? 201 : 200).json({ review });
};

export const deleteReview: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const productId = param(req, "productId");
  await reviews.deleteReview(user.id, productId);
  await createAuditLog({
    userId: user.id,
    action: "REVIEW_DELETED",
    entityType: "Review",
    metadata: { productId },
    ipAddress: extractIp(req),
  });
  res.status(204).end();
};

// ── Buyer: wishlist ──────────────────────────────────────────────────────

export const wishlist: RequestHandler = async (req, res) => {
  res.json({ items: await engagement.listWishlist(currentUser(req).id) });
};

export const wishlistIds: RequestHandler = async (req, res) => {
  res.json({ productIds: await engagement.wishlistProductIds(currentUser(req).id) });
};

export const addToWishlist: RequestHandler = async (req, res) => {
  const buyerId = currentUser(req).id;
  await engagement.addToWishlist(buyerId, param(req, "productId"));
  res.json({ productIds: await engagement.wishlistProductIds(buyerId) });
};

export const removeFromWishlist: RequestHandler = async (req, res) => {
  const buyerId = currentUser(req).id;
  await engagement.removeFromWishlist(buyerId, param(req, "productId"));
  res.json({ productIds: await engagement.wishlistProductIds(buyerId) });
};

// ── Admin ────────────────────────────────────────────────────────────────

export const adminReviews: RequestHandler = async (req, res) => {
  res.json(await reviews.listReviewsForAdmin(adminReviewListQuerySchema.parse(req.query)));
};

export const adminSetReviewHidden: RequestHandler = async (req, res) => {
  const { review, changed } = await reviews.setReviewHidden(param(req, "id"), req.body.hidden);
  if (changed) {
    await createAuditLog({
      userId: currentUser(req).id,
      action: review.hidden ? "REVIEW_HIDDEN" : "REVIEW_RESTORED",
      entityType: "Review",
      entityId: review.id,
      metadata: { productId: review.productId },
      ipAddress: extractIp(req),
    });
  }
  res.json({ review, changed });
};

export const adminMessages: RequestHandler = async (req, res) => {
  res.json(await engagement.listContactMessages(contactListQuerySchema.parse(req.query)));
};

export const adminResolveMessage: RequestHandler = async (req, res) => {
  const message = await engagement.setContactResolved(param(req, "id"), req.body.resolved);
  await createAuditLog({
    userId: currentUser(req).id,
    action: message.resolved ? "CONTACT_MESSAGE_RESOLVED" : "CONTACT_MESSAGE_REOPENED",
    entityType: "ContactMessage",
    entityId: message.id,
    ipAddress: extractIp(req),
  });
  res.json({ message });
};
