import type { RequestHandler } from "express";
import { createAuditLog, extractIp } from "../services/audit.service.js";
import * as buyer from "../services/buyer.service.js";
import { currentUser } from "../utils/http.js";

export const getProfile: RequestHandler = async (req, res) => {
  res.json({ profile: await buyer.getBuyerProfile(currentUser(req).id) });
};

export const updateProfile: RequestHandler = async (req, res) => {
  const user = currentUser(req);
  const result = await buyer.updateBuyerProfile(user.id, req.body);
  if (result.changed.length > 0) {
    await createAuditLog({
      userId: user.id,
      action: "BUYER_PROFILE_UPDATED",
      entityType: "BuyerProfile",
      entityId: user.id,
      metadata: { changed: result.changed },
      ipAddress: extractIp(req),
    });
  }
  res.json(result);
};
