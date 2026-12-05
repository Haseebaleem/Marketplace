import { z } from "zod";
import { optionalField, roleSchema } from "./common.js";

const optionalTrimmed = (max: number) => optionalField(z.string().trim().max(max));

const booleanQuery = z.preprocess(
  (v) => (v === "true" ? true : v === "false" ? false : v === "" ? undefined : v),
  z.boolean().optional(),
).optional();

export const adminUserListQuerySchema = z.object({
  role: roleSchema.optional(),
  search: optionalTrimmed(120),
  suspended: booleanQuery,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;

export const suspendUserSchema = z.object({
  suspended: z.boolean(),
  reason: optionalTrimmed(500),
});
export type SuspendUserInput = z.infer<typeof suspendUserSchema>;

export const adminProductListQuerySchema = z.object({
  search: optionalTrimmed(120),
  flagged: booleanQuery,
  active: booleanQuery,
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;

export const flagProductSchema = z.object({
  reason: z.string().trim().min(3, "Give a short reason").max(500),
});
export type FlagProductInput = z.infer<typeof flagProductSchema>;

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  parentId: z.uuid().nullable().optional(),
});
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;

export const categoryUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  parentId: z.uuid().nullable().optional(),
});
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

export const auditLogQuerySchema = z.object({
  action: optionalTrimmed(60),
  entityType: optionalTrimmed(60),
  entityId: optionalTrimmed(60),
  userId: optionalField(z.uuid()),
  from: optionalField(z.coerce.date()),
  to: optionalField(z.coerce.date()),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
