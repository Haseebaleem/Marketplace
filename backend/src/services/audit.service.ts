import type { Prisma } from "../generated/prisma/client.js";
import type { Request } from "express";
import { prisma } from "../config/prisma.js";
import { logger } from "../config/logger.js";

export type AuditAction =
  | "USER_REGISTERED"
  | "USER_LOGIN"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET"
  | "USER_SUSPENDED"
  | "USER_UNSUSPENDED"
  | "SUPPLIER_PROFILE_UPDATED"
  | "PRODUCT_CREATED"
  | "PRODUCT_UPDATED"
  | "PRODUCT_DELETED"
  | "PRODUCT_FLAGGED"
  | "PRODUCT_UNFLAGGED"
  | "PRODUCT_REMOVED"
  | "BUYER_PROFILE_UPDATED"
  | "PAYMENT_FAILED"
  | "ORDER_ITEMS_SHIPPED"
  | "ORDER_CREATED"
  | "ORDER_PAID"
  | "ORDER_PROCESSED"
  | "ORDER_SHIPPED"
  | "ORDER_DELIVERED"
  | "ORDER_CANCELLED"
  | "ORDER_REFUNDED"
  | "CATEGORY_CREATED"
  | "CATEGORY_UPDATED"
  | "CATEGORY_DELETED"
  | "REVIEW_CREATED"
  | "REVIEW_UPDATED"
  | "REVIEW_DELETED"
  | "REVIEW_HIDDEN"
  | "REVIEW_RESTORED"
  | "CONTACT_MESSAGE_RECEIVED"
  | "CONTACT_MESSAGE_RESOLVED"
  | "CONTACT_MESSAGE_REOPENED"
  | "IDENTITY_VERIFIED"
  | "NAFATH_REQUESTED"
  | "PAYMENT_STARTED"
  | "PAYMENT_REFUNDED"
  | "PAYMENT_REFUND_FAILED"
  | "PAYOUT_RECORDED";

export interface AuditLogInput {
  userId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

export const extractIp = (req: Request): string | null => {
  // trust proxy is enabled; req.ip respects X-Forwarded-For.
  return req.ip ?? null;
};

export const createAuditLog = async (input: AuditLogInput): Promise<void> => {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    // Audit logging must never break a request — log and swallow.
    logger.error("Failed to write audit log", {
      err: err instanceof Error ? err.message : err,
      action: input.action,
      entityType: input.entityType,
    });
  }
};
