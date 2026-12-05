import type { Prisma } from "../generated/prisma/client.js";
import type { ProductCard } from "@marketplace/shared";

/**
 * Prisma `include` used wherever a product is rendered as a card: cover
 * image, category, and the supplier's public store identity.
 */
export const productCardInclude = {
  images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
  category: { select: { id: true, name: true, slug: true } },
  supplier: {
    select: {
      suspended: true,
      supplierProfile: { select: { storeName: true, storeSlug: true } },
    },
  },
} satisfies Prisma.ProductInclude;

export type ProductWithCard = Prisma.ProductGetPayload<{
  include: typeof productCardInclude;
}>;

export const toProductCard = (p: ProductWithCard): ProductCard => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  price: p.price.toFixed(2),
  stock: p.stock,
  coverImage: p.images[0]?.url ?? null,
  category: p.category,
  store: p.supplier.supplierProfile
    ? {
        storeName: p.supplier.supplierProfile.storeName,
        storeSlug: p.supplier.supplierProfile.storeSlug,
      }
    : null,
  ratingAvg: p.ratingAvg.toFixed(2),
  ratingCount: p.ratingCount,
  createdAt: p.createdAt.toISOString(),
});

/** "Ayesha Khan" → "Ayesha K.": reviews never show a buyer's full name. */
export const reviewerName = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Customer";
  const first = parts[0]!;
  const last = parts.length > 1 ? ` ${parts[parts.length - 1]![0]!.toUpperCase()}.` : "";
  return `${first}${last}`;
};

/**
 * A product is visible on the storefront (and purchasable) only when the
 * supplier listed it, no admin has flagged it, and the supplier account is
 * not suspended.
 */
export const visibleProductWhere = {
  active: true,
  flagged: false,
  supplier: { suspended: false },
} satisfies Prisma.ProductWhereInput;
