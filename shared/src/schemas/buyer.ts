import { z } from "zod";
import { addressSchema } from "./order.js";

export const buyerProfileUpdateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120).optional(),
  /** "" clears the saved phone number. */
  phone: z
    .string()
    .trim()
    .max(30)
    .transform((v) => (v === "" ? null : v))
    .optional(),
  defaultAddress: addressSchema.nullable().optional(),
});
export type BuyerProfileUpdate = z.infer<typeof buyerProfileUpdateSchema>;
