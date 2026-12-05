import { Router } from "express";
import {
  adminStatusChangeSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  contactResolveSchema,
  reviewVisibilitySchema,
  flagProductSchema,
  orderNotesSchema,
  suspendUserSchema,
} from "@marketplace/shared";
import * as admin from "../controllers/admin.controller.js";
import * as engagement from "../controllers/engagement.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const adminRoutes = Router()
  .use(requireAuth, requireRole("ADMIN"))
  .get("/dashboard", admin.dashboard)

  .get("/users", admin.listUsers)
  .patch("/users/:id/suspension", validate(suspendUserSchema), admin.setSuspension)

  .get("/products", admin.listProducts)
  .post("/products/:id/flag", validate(flagProductSchema), admin.flagProduct)
  .post("/products/:id/unflag", admin.unflagProduct)
  .delete("/products/:id", validate(admin.removeProductSchema), admin.removeProduct)

  .get("/orders", admin.listOrders)
  .get("/orders/:id", admin.getOrder)
  .post("/orders/:id/status", validate(adminStatusChangeSchema), admin.changeOrderStatus)
  .post("/orders/:id/refund", validate(orderNotesSchema), admin.refundOrder)

  .get("/categories", admin.listCategories)
  .post("/categories", validate(categoryCreateSchema), admin.createCategory)
  .patch("/categories/:id", validate(categoryUpdateSchema), admin.updateCategory)
  .delete("/categories/:id", admin.deleteCategory)

  .get("/reviews", engagement.adminReviews)
  .patch("/reviews/:id", validate(reviewVisibilitySchema), engagement.adminSetReviewHidden)

  .get("/messages", engagement.adminMessages)
  .patch("/messages/:id", validate(contactResolveSchema), engagement.adminResolveMessage)

  .get("/audit-logs", admin.listAuditLogs);
