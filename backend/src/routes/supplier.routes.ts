import { Router } from "express";
import {
  productCreateBodySchema,
  productUpdateBodySchema,
  shipItemsSchema,
  subOrderCancelSchema,
  supplierProfileUpdateSchema,
} from "@marketplace/shared";
import * as finance from "../controllers/finance.controller.js";
import * as supplier from "../controllers/supplier.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { requireVerifiedSeller } from "../middleware/identity.js";
import { requireProductOwnership as owns } from "../middleware/productOwnership.js";
import { uploadLogo, uploadProductImages } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";

export const supplierRoutes = Router()
  .use(requireAuth, requireRole("SUPPLIER"))
  .get("/dashboard", supplier.dashboard)
  .get("/profile", supplier.getProfile)
  .patch("/profile", uploadLogo, validate(supplierProfileUpdateSchema), supplier.updateProfile)

  .get("/products", supplier.listProducts)
  .post("/products", requireVerifiedSeller, uploadProductImages, validate(productCreateBodySchema), supplier.createProduct)
  .get("/products/:id", owns, supplier.getProduct)
  .patch("/products/:id", owns, validate(productUpdateBodySchema), supplier.updateProduct)
  .delete("/products/:id", owns, supplier.deleteProduct)
  .post("/products/:id/images", owns, uploadProductImages, supplier.addImages)
  .delete("/products/:id/images/:imageId", owns, supplier.removeImage)

  .get("/orders", supplier.listOrders)
  .get("/orders/:id", supplier.getOrder)
  .post("/orders/:id/process", supplier.processOrder)
  .post("/orders/:id/ship", validate(shipItemsSchema), supplier.shipOrder)
  .post("/orders/:id/cancel", validate(subOrderCancelSchema), supplier.cancelOrder)

  .get("/payouts", finance.supplierPayouts)
  .get("/payouts/:id", finance.supplierPayout);
