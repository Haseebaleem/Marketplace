import type { RequestHandler } from "express";
import * as authService from "../services/auth.service.js";
import { createAuditLog, extractIp } from "../services/audit.service.js";
import { enqueueEmail, passwordChangedEmail, passwordResetEmail, welcomeEmail } from "../services/email.service.js";
import { currentUser } from "../utils/http.js";

export const register: RequestHandler = async (req, res) => {
  const result = await authService.register(req.body);
  await enqueueEmail({
    ...welcomeEmail(result.user.name, result.user.role, result.user.locale),
    to: result.user.email,
  });
  await createAuditLog({
    userId: result.user.id,
    action: "USER_REGISTERED",
    entityType: "User",
    entityId: result.user.id,
    metadata: { email: result.user.email, role: result.user.role },
    ipAddress: extractIp(req),
  });
  res.status(201).json(result);
};

export const login: RequestHandler = async (req, res) => {
  const result = await authService.login(req.body);
  await createAuditLog({
    userId: result.user.id,
    action: "USER_LOGIN",
    entityType: "User",
    entityId: result.user.id,
    ipAddress: extractIp(req),
  });
  res.json(result);
};

export const me: RequestHandler = async (req, res) => {
  const user = await authService.getCurrentUser(currentUser(req).id);
  res.json({ user });
};

export const changePassword: RequestHandler = async (req, res) => {
  const result = await authService.changePassword(currentUser(req).id, req.body);
  await enqueueEmail({ ...passwordChangedEmail(result.user.name, result.user.locale), to: result.user.email });
  await createAuditLog({
    userId: result.user.id,
    action: "PASSWORD_CHANGED",
    entityType: "User",
    entityId: result.user.id,
    ipAddress: extractIp(req),
  });
  res.json(result);
};

/** Always 200 with the same body, whether or not the email has an account. */
export const forgotPassword: RequestHandler = async (req, res) => {
  const reset = await authService.createPasswordReset(req.body.email);
  if (reset) {
    await enqueueEmail({ ...passwordResetEmail(reset.user.name, reset.token, reset.user.locale), to: reset.user.email });
    await createAuditLog({
      userId: reset.user.id,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: reset.user.id,
      ipAddress: extractIp(req),
    });
  }
  res.json({ ok: true, message: "If an account exists for that email, a reset link is on its way." });
};

export const resetPassword: RequestHandler = async (req, res) => {
  const user = await authService.resetPassword(req.body);
  await enqueueEmail({ ...passwordChangedEmail(user.name, user.locale), to: user.email });
  await createAuditLog({
    userId: user.id,
    action: "PASSWORD_RESET",
    entityType: "User",
    entityId: user.id,
    ipAddress: extractIp(req),
  });
  res.json({ ok: true });
};
