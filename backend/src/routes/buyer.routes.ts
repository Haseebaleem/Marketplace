import { Router } from "express";
import {
  buyerProfileUpdateSchema,
  cartAddSchema,
  cartUpdateSchema,
  checkoutSchema,
  mockPaymentSchema,
  orderNotesSchema,
  reviewInputSchema,
} from "@marketplace/shared";
import * as buyer from "../controllers/buyer.controller.js";
import * as cart from "../controllers/cart.controller.js";
import * as engagement from "../controllers/engagement.controller.js";
import * as orders from "../controllers/orders.controller.js";
import * as ksa from "../controllers/ksa.controller.js";
import * as finance from "../controllers/finance.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { checkoutRateLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";

const buyerOnly = [requireAuth, requireRole("BUYER")];

export const cartRoutes = Router()
  .use(buyerOnly)
  .get("/", cart.getCart)
  .post("/items", validate(cartAddSchema), cart.addItem)
  .patch("/items/:productId", validate(cartUpdateSchema), cart.updateItem)
  .delete("/items/:productId", cart.removeItem)
  .delete("/", cart.clearCart);

export const orderRoutes = Router()
  .use(buyerOnly)
  .post("/checkout", checkoutRateLimiter, validate(checkoutSchema), orders.checkout)
  .get("/", orders.listOrders)
  .get("/:id", orders.getOrder)
  .get("/:id/invoices", finance.buyerOrderInvoices)
  .get("/:id/invoices/:invoiceId", finance.buyerInvoice)
  .post("/:id/pay", checkoutRateLimiter, validate(mockPaymentSchema), orders.payOrder)
  .post("/:id/payment-session", checkoutRateLimiter, ksa.startPayment)
  .post("/:id/payment-verify", checkoutRateLimiter, ksa.verifyPayment)
  .post("/:id/cancel", validate(orderNotesSchema), orders.cancelOrder)
  .post("/:id/confirm-delivery", orders.confirmDelivery)
  .post("/:id/stores/:subOrderId/cancel", validate(orderNotesSchema), orders.cancelSubOrder)
  .post("/:id/stores/:subOrderId/confirm-delivery", orders.confirmSubOrderDelivery);

export const buyerRoutes = Router()
  .use(buyerOnly)
  .get("/profile", buyer.getProfile)
  .patch("/profile", validate(buyerProfileUpdateSchema), buyer.updateProfile);

export const wishlistRoutes = Router()
  .use(buyerOnly)
  .get("/", engagement.wishlist)
  .get("/ids", engagement.wishlistIds)
  .put("/:productId", engagement.addToWishlist)
  .delete("/:productId", engagement.removeFromWishlist);

export const buyerReviewRoutes = Router()
  .use(buyerOnly)
  .get("/", engagement.myReviewables)
  .get("/eligibility/:productId", engagement.reviewEligibility)
  .post("/", validate(reviewInputSchema), engagement.saveReview)
  .delete("/:productId", engagement.deleteReview);
