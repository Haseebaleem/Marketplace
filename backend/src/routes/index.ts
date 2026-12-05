import { Router } from "express";
import { runJobs } from "../controllers/jobs.controller.js";
import { adminRoutes } from "./admin.routes.js";
import { authRoutes } from "./auth.routes.js";
import { buyerReviewRoutes, buyerRoutes, cartRoutes, orderRoutes, wishlistRoutes } from "./buyer.routes.js";
import {
  categoryRoutes,
  configRoutes,
  contactRoutes,
  paymentRoutes,
  healthRoutes,
  productRoutes,
  reviewRoutes,
  storeRoutes,
  trackRoutes,
} from "./public.routes.js";
import { supplierRoutes } from "./supplier.routes.js";

export { healthRoutes };

/** Everything under /api/v1. */
export const apiRouter = Router()
  .use("/health", healthRoutes)
  .get("/internal/jobs", runJobs)
  .use("/config", configRoutes)
  .use("/auth", authRoutes)
  .use("/payments", paymentRoutes)
  .use("/categories", categoryRoutes)
  .use("/products", productRoutes)
  .use("/stores", storeRoutes)
  .use("/reviews", reviewRoutes)
  .use("/contact", contactRoutes)
  .use("/track-order", trackRoutes)
  .use("/wishlist", wishlistRoutes)
  .use("/buyer/reviews", buyerReviewRoutes)
  .use("/cart", cartRoutes)
  .use("/orders", orderRoutes)
  .use("/buyer", buyerRoutes)
  .use("/supplier", supplierRoutes)
  .use("/admin", adminRoutes);
