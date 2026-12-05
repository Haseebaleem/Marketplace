import { Router } from "express";
import { contactSchema, trackOrderSchema } from "@marketplace/shared";
import * as catalog from "../controllers/catalog.controller.js";
import * as engagement from "../controllers/engagement.controller.js";
import * as health from "../controllers/health.controller.js";
import * as ksa from "../controllers/ksa.controller.js";
import { optionalAuth } from "../middleware/auth.js";
import { contactRateLimiter, paymentCallbackRateLimiter, trackOrderRateLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { cached } from "../utils/cache.js";

/** Storefront + health: no auth. */
export const healthRoutes = Router().get("/", health.health);

export const categoryRoutes = Router().get("/", cached(600), catalog.listCategories);

export const productRoutes = Router()
  .get("/", cached(60), catalog.listProducts)
  .get("/:slug", cached(60), catalog.getProduct)
  .get("/:slug/related", cached(300), catalog.relatedProducts)
  .get("/:slug/bought-together", cached(300), engagement.boughtTogether)
  .get("/:slug/reviews", cached(120), engagement.productReviews);

export const storeRoutes = Router()
  .get("/", cached(120), engagement.listStores)
  .get("/:slug", cached(60), catalog.getStore);

export const reviewRoutes = Router().get("/featured", cached(300), engagement.featuredReviews);

export const contactRoutes = Router().post("/", contactRateLimiter, optionalAuth, validate(contactSchema), engagement.contact);

export const trackRoutes = Router().post("/", trackOrderRateLimiter, validate(trackOrderSchema), engagement.trackOrder);

export const configRoutes = Router().get("/", ksa.publicConfig);

/** Gateway → API notices. No auth: the payment is re-read from the gateway. */
export const paymentRoutes = Router().post("/moyasar/callback", paymentCallbackRateLimiter, ksa.moyasarCallback);
