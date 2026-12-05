import { z } from "zod";
import { storeNameSchema } from "./auth.js";
import { supplierBankSchema } from "./finance.js";

export const storeDescriptionSchema = z
  .string()
  .trim()
  .max(2000, "Description must be at most 2000 characters")
  .optional();

export const supplierProfileUpdateSchema = z
  .object({
    storeName: storeNameSchema.optional(),
    description: storeDescriptionSchema,
  })
  .extend(supplierBankSchema.shape);

export const supplierProfileResponseSchema = z.object({
  id: z.uuid(),
  storeName: z.string(),
  storeSlug: z.string(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
  /** The owner's own payout details (never public). */
  iban: z.string().nullable(),
  bankName: z.string().nullable(),
  accountHolder: z.string().nullable(),
});

export type SupplierProfileUpdate = z.infer<typeof supplierProfileUpdateSchema>;
export type SupplierProfileResponse = z.infer<
  typeof supplierProfileResponseSchema
>;
