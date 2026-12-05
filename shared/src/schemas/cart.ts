import { z } from "zod";

export const MAX_CART_QUANTITY = 99;

export const cartQuantitySchema = z.coerce
  .number({ error: "Quantity must be a number" })
  .int("Quantity must be a whole number")
  .min(1, "Quantity must be at least 1")
  .max(MAX_CART_QUANTITY, `Quantity cannot exceed ${MAX_CART_QUANTITY}`);

export const cartAddSchema = z.object({
  productId: z.uuid("productId must be a valid UUID"),
  quantity: cartQuantitySchema.default(1),
});

export const cartUpdateSchema = z.object({
  quantity: cartQuantitySchema,
});

export type CartAddInput = z.infer<typeof cartAddSchema>;
export type CartUpdateInput = z.infer<typeof cartUpdateSchema>;
