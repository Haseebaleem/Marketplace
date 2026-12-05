import { Router } from "express";
import {
  nafathSandboxDecisionSchema,
  nafathStartSchema,
  preferencesSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@marketplace/shared";
import * as auth from "../controllers/auth.controller.js";
import * as ksa from "../controllers/ksa.controller.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import {
  changePasswordRateLimiter,
  loginRateLimiter,
  nafathPollRateLimiter,
  nafathRateLimiter,
  passwordResetRateLimiter,
  registerRateLimiter,
} from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";

export const authRoutes = Router()
  .post("/register", registerRateLimiter, validate(registerSchema), auth.register)
  .post("/login", loginRateLimiter, validate(loginSchema), auth.login)
  .get("/me", requireAuth, auth.me)
  .patch("/me/preferences", requireAuth, validate(preferencesSchema), ksa.updatePreferences)
  .post("/nafath/requests", nafathRateLimiter, optionalAuth, validate(nafathStartSchema), ksa.startNafath)
  .get("/nafath/requests/:id", nafathPollRateLimiter, optionalAuth, ksa.pollNafath)
  .post("/nafath/requests/:id/sandbox", nafathPollRateLimiter, validate(nafathSandboxDecisionSchema), ksa.sandboxNafath)
  .post("/change-password", requireAuth, changePasswordRateLimiter, validate(changePasswordSchema), auth.changePassword)
  .post("/forgot-password", passwordResetRateLimiter, validate(forgotPasswordSchema), auth.forgotPassword)
  .post("/reset-password", passwordResetRateLimiter, validate(resetPasswordSchema), auth.resetPassword);
