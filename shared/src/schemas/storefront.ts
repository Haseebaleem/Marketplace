import { z } from "zod";
import { optionalField } from "./common.js";

export const productSortSchema = z.enum([
  "newest",
  "price_asc",
  "price_desc",
  "name_asc",
  "popular",
  "rating",
]);
export type ProductSort = z.infer<typeof productSortSchema>;

const optionalMoney = optionalField(z.coerce.number().min(0).max(999_999.99));

const optionalTrimmed = (max: number) => optionalField(z.string().trim().max(max));

/** Query string accepted by GET /products (public browse). */
export const productListQuerySchema = z
  .object({
    search: optionalTrimmed(100),
    /** Category slug. Includes products from all descendant categories. */
    category: optionalTrimmed(120),
    /** Supplier store slug. */
    store: optionalTrimmed(120),
    minPrice: optionalMoney,
    maxPrice: optionalMoney,
    /** "true": only products with stock left. */
    inStock: optionalField(z.enum(["true", "false"])),
    /** Minimum average star rating (1-5). */
    minRating: optionalField(z.coerce.number().int().min(1).max(5)),
    sort: productSortSchema.default("newest"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(60).default(12),
  })
  .refine(
    (q) =>
      q.minPrice === undefined ||
      q.maxPrice === undefined ||
      q.minPrice <= q.maxPrice,
    { message: "minPrice must be less than or equal to maxPrice", path: ["minPrice"] },
  );

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
