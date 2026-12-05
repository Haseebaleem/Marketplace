import type { Prisma } from "../generated/prisma/client.js";
import type {
  Paginated,
  ProductCard,
  ProductListQuery,
  PublicProductDetail,
  PublicStore,
  StoreListQuery,
} from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { NotFoundError } from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { categoryPath, descendantIdsBySlug } from "./category.service.js";
import {
  productCardInclude,
  toProductCard,
  visibleProductWhere,
} from "./serializers.js";

const orderByFor = (
  sort: ProductListQuery["sort"],
): Prisma.ProductOrderByWithRelationInput[] => {
  switch (sort) {
    case "price_asc":
      return [{ price: "asc" }, { id: "asc" }];
    case "price_desc":
      return [{ price: "desc" }, { id: "asc" }];
    case "name_asc":
      return [{ name: "asc" }, { id: "asc" }];
    case "popular":
      // Units ordered is close enough to "best selling" and needs no extra column.
      return [{ orderItems: { _count: "desc" } }, { ratingCount: "desc" }, { createdAt: "desc" }, { id: "asc" }];
    case "rating":
      return [{ ratingAvg: "desc" }, { ratingCount: "desc" }, { createdAt: "desc" }, { id: "asc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
};

const emptyPage = (page: number, limit: number): Paginated<ProductCard> => ({
  data: [],
  pagination: paginationMeta(page, limit, 0),
});

export const listPublicProducts = async (
  query: ProductListQuery,
): Promise<Paginated<ProductCard>> => {
  const where: Prisma.ProductWhereInput = { ...visibleProductWhere };
  const and: Prisma.ProductWhereInput[] = [];

  if (query.search) {
    and.push({
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  if (query.category) {
    const ids = await descendantIdsBySlug(query.category);
    if (!ids) return emptyPage(query.page, query.limit);
    and.push({ categoryId: { in: ids } });
  }

  if (query.store) {
    and.push({
      supplier: {
        suspended: false,
        supplierProfile: { storeSlug: query.store },
      },
    });
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    and.push({
      price: {
        ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
        ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
      },
    });
  }

  if (query.inStock === "true") and.push({ stock: { gt: 0 } });
  if (query.minRating !== undefined) and.push({ ratingAvg: { gte: query.minRating }, ratingCount: { gt: 0 } });

  if (and.length > 0) where.AND = and;

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: orderByFor(query.sort),
      ...paginate(query.page, query.limit),
      include: productCardInclude,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    data: rows.map(toProductCard),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const getPublicProductBySlug = async (
  slug: string,
): Promise<PublicProductDetail> => {
  const product = await prisma.product.findFirst({
    where: { slug, ...visibleProductWhere },
    include: {
      images: { orderBy: { order: "asc" } },
      category: { select: { id: true, name: true, slug: true } },
      supplier: {
        select: {
          supplierProfile: {
            select: {
              storeName: true,
              storeSlug: true,
              logoUrl: true,
              description: true,
            },
          },
        },
      },
    },
  });
  if (!product) {
    throw new NotFoundError("Product not found");
  }
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price.toFixed(2),
    stock: product.stock,
    coverImage: product.images[0]?.url ?? null,
    images: product.images.map((i) => ({ id: i.id, url: i.url, order: i.order })),
    category: product.category,
    categoryPath: await categoryPath(product.categoryId),
    store: product.supplier.supplierProfile,
    ratingAvg: product.ratingAvg.toFixed(2),
    ratingCount: product.ratingCount,
    createdAt: product.createdAt.toISOString(),
  };
};

export const getPublicStore = async (slug: string): Promise<PublicStore> => {
  const profile = await prisma.supplierProfile.findUnique({
    where: { storeSlug: slug },
    include: { user: { select: { id: true, suspended: true, createdAt: true } } },
  });
  if (!profile || profile.user.suspended) {
    throw new NotFoundError("Store not found");
  }
  return (await storeStats([profile]))[0]!;
};

type StoreProfileRow = {
  storeName: string;
  storeSlug: string;
  description: string | null;
  logoUrl: string | null;
  user: { id: string; createdAt: Date };
};

/** Product counts and review-weighted ratings for a batch of stores. */
const storeStats = async (profiles: StoreProfileRow[]): Promise<PublicStore[]> => {
  if (profiles.length === 0) return [];
  const ids = profiles.map((p) => p.user.id);
  const [counts, rated] = await Promise.all([
    prisma.product.groupBy({
      by: ["supplierId"],
      where: { supplierId: { in: ids }, ...visibleProductWhere },
      _count: { _all: true },
    }),
    prisma.product.findMany({
      where: { supplierId: { in: ids }, ratingCount: { gt: 0 }, ...visibleProductWhere },
      select: { supplierId: true, ratingAvg: true, ratingCount: true },
    }),
  ]);
  const countBy = new Map(counts.map((c) => [c.supplierId, c._count._all]));
  // Weighted by review count, so one 5-star review doesn't outrank fifty 4-star ones.
  const ratings = new Map<string, { sum: number; n: number }>();
  for (const p of rated) {
    const acc = ratings.get(p.supplierId) ?? { sum: 0, n: 0 };
    acc.sum += Number(p.ratingAvg) * p.ratingCount;
    acc.n += p.ratingCount;
    ratings.set(p.supplierId, acc);
  }
  return profiles.map((p) => {
    const r = ratings.get(p.user.id);
    return {
      storeName: p.storeName,
      storeSlug: p.storeSlug,
      description: p.description,
      logoUrl: p.logoUrl,
      memberSince: p.user.createdAt.toISOString(),
      productCount: countBy.get(p.user.id) ?? 0,
      ratingAvg: r ? (r.sum / r.n).toFixed(2) : null,
      ratingCount: r?.n ?? 0,
    };
  });
};

/** Public store directory: active sellers with at least one visible product, biggest first. */
export const listPublicStores = async (query: StoreListQuery): Promise<Paginated<PublicStore>> => {
  const where: Prisma.SupplierProfileWhereInput = {
    user: { suspended: false, products: { some: visibleProductWhere } },
    ...(query.search ? { storeName: { contains: query.search, mode: "insensitive" } } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.supplierProfile.findMany({
      where,
      orderBy: [{ user: { products: { _count: "desc" } } }, { storeName: "asc" }],
      ...paginate(query.page, query.limit),
      include: { user: { select: { id: true, createdAt: true } } },
    }),
    prisma.supplierProfile.count({ where }),
  ]);
  return { data: await storeStats(rows), pagination: paginationMeta(query.page, query.limit, total) };
};

/**
 * "You may also like": the same category first, then its parent category's
 * other branches, best sellers first, never the product itself.
 */
export const relatedProducts = async (
  productId: string,
  categoryId: string,
  take = 8,
): Promise<ProductCard[]> => {
  const sameCategory = await prisma.product.findMany({
    where: { ...visibleProductWhere, categoryId, NOT: { id: productId } },
    orderBy: [{ orderItems: { _count: "desc" } }, { ratingAvg: "desc" }, { createdAt: "desc" }],
    take,
    include: productCardInclude,
  });
  if (sameCategory.length >= take) return sameCategory.map(toProductCard);

  const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { parentId: true } });
  const siblingRoot = category?.parentId ?? categoryId;
  const family = await prisma.category.findMany({
    where: { OR: [{ id: siblingRoot }, { parentId: siblingRoot }] },
    select: { id: true },
  });
  const more = await prisma.product.findMany({
    where: {
      ...visibleProductWhere,
      categoryId: { in: family.map((c) => c.id) },
      id: { notIn: [productId, ...sameCategory.map((p) => p.id)] },
    },
    orderBy: [{ orderItems: { _count: "desc" } }, { createdAt: "desc" }],
    take: take - sameCategory.length,
    include: productCardInclude,
  });
  return [...sameCategory, ...more].map(toProductCard);
};

/** "Frequently bought together": other products from orders that contained this one. */
export const boughtTogether = async (productId: string, take = 4): Promise<ProductCard[]> => {
  const orders = await prisma.orderItem.findMany({
    where: { productId, subOrder: { status: { notIn: ["CANCELLED", "PENDING"] } } },
    select: { orderId: true },
    orderBy: { order: { createdAt: "desc" } },
    take: 200,
  });
  if (orders.length === 0) return [];
  const companions = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: { orderId: { in: orders.map((o) => o.orderId) }, NOT: { productId } },
    _count: { productId: true },
    orderBy: { _count: { productId: "desc" } },
    take: take * 2,
  });
  if (companions.length === 0) return [];
  const rows = await prisma.product.findMany({
    where: { ...visibleProductWhere, id: { in: companions.map((c) => c.productId) } },
    include: productCardInclude,
  });
  const rank = new Map(companions.map((c, i) => [c.productId, i]));
  return rows
    .sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0))
    .slice(0, take)
    .map(toProductCard);
};
