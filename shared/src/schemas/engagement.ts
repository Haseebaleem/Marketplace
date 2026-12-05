import { z } from "zod";
import { emailSchema } from "./auth.js";
import { optionalField } from "./common.js";

/** Buyer review of a product they received. */
export const reviewInputSchema = z.object({
  productId: z.uuid("Invalid product"),
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: optionalField(z.string().trim().max(120, "Keep the title under 120 characters")),
  body: z
    .string()
    .trim()
    .min(10, "Tell other shoppers a little more (10+ characters)")
    .max(2000, "Keep it under 2000 characters"),
});
export type ReviewInput = z.infer<typeof reviewInputSchema>;

export const reviewSortSchema = z.enum(["newest", "highest", "lowest"]);
export type ReviewSort = z.infer<typeof reviewSortSchema>;

export const reviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sort: reviewSortSchema.default("newest"),
  rating: optionalField(z.coerce.number().int().min(1).max(5)),
});
export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;

export const adminReviewListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: optionalField(z.string().trim().max(100)),
  hidden: optionalField(z.enum(["true", "false"])),
});
export type AdminReviewListQuery = z.infer<typeof adminReviewListQuerySchema>;

export const reviewVisibilitySchema = z.object({ hidden: z.boolean() });

/** Public contact form. */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: emailSchema,
  subject: z.string().trim().min(3, "Add a subject").max(120),
  message: z.string().trim().min(20, "Please write at least 20 characters").max(4000),
});
export type ContactInput = z.infer<typeof contactSchema>;

export const contactListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  resolved: optionalField(z.enum(["true", "false"])),
});
export type ContactListQuery = z.infer<typeof contactListQuerySchema>;

export const contactResolveSchema = z.object({ resolved: z.boolean() });

/** Order tracking without signing in: the order number plus the email it was placed with. */
export const trackOrderSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().min(4, "Enter your order number").max(40),
  email: emailSchema,
});
export type TrackOrderInput = z.infer<typeof trackOrderSchema>;

export const storeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
  search: optionalField(z.string().trim().max(100)),
});
export type StoreListQuery = z.infer<typeof storeListQuerySchema>;
