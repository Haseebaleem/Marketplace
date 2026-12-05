import type { Prisma } from "../generated/prisma/client.js";
import type {
  AdminReviewListQuery,
  AdminReviewView,
  FeaturedReview,
  Paginated,
  ProductReviewsResponse,
  RatingSummary,
  ReviewablePurchase,
  ReviewEligibility,
  ReviewInput,
  ReviewListQuery,
  ReviewView,
} from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { reviewerName, visibleProductWhere } from "./serializers.js";

type Tx = Prisma.TransactionClient;

const reviewInclude = { buyer: { select: { name: true } } } satisfies Prisma.ReviewInclude;
type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>;

const toReviewView = (r: ReviewRow): ReviewView => ({
  id: r.id,
  rating: r.rating,
  title: r.title,
  body: r.body,
  author: reviewerName(r.buyer.name),
  verifiedPurchase: true,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const withHidden = (r: ReviewRow) => ({ ...toReviewView(r), hidden: r.hidden });

/** Recomputes the product's denormalised rating from its visible reviews. */
const refreshProductRating = async (tx: Tx, productId: string) => {
  const agg = await tx.review.aggregate({
    where: { productId, hidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await tx.product.update({
    where: { id: productId },
    data: { ratingAvg: (agg._avg.rating ?? 0).toFixed(2), ratingCount: agg._count._all },
  });
};

const ratingSummary = async (productId: string): Promise<RatingSummary> => {
  const groups = await prisma.review.groupBy({
    by: ["rating"],
    where: { productId, hidden: false },
    _count: { _all: true },
  });
  const distribution: RatingSummary["distribution"] = [0, 0, 0, 0, 0];
  let sum = 0;
  let count = 0;
  for (const g of groups) {
    distribution[g.rating - 1] = g._count._all;
    sum += g.rating * g._count._all;
    count += g._count._all;
  }
  return { average: count ? (sum / count).toFixed(2) : "0.00", count, distribution };
};

const visibleProductBySlug = async (slug: string) => {
  const product = await prisma.product.findFirst({
    where: { slug, ...visibleProductWhere },
    select: { id: true },
  });
  if (!product) throw new NotFoundError("Product not found");
  return product;
};

export const listProductReviews = async (
  slug: string,
  query: ReviewListQuery,
): Promise<ProductReviewsResponse> => {
  const { id } = await visibleProductBySlug(slug);
  const where: Prisma.ReviewWhereInput = {
    productId: id,
    hidden: false,
    ...(query.rating ? { rating: query.rating } : {}),
  };
  const orderBy: Prisma.ReviewOrderByWithRelationInput[] =
    query.sort === "highest"
      ? [{ rating: "desc" }, { createdAt: "desc" }]
      : query.sort === "lowest"
        ? [{ rating: "asc" }, { createdAt: "desc" }]
        : [{ createdAt: "desc" }];
  const [rows, total, summary] = await Promise.all([
    prisma.review.findMany({ where, orderBy, ...paginate(query.page, query.limit), include: reviewInclude }),
    prisma.review.count({ where }),
    ratingSummary(id),
  ]);
  return {
    data: rows.map(toReviewView),
    pagination: paginationMeta(query.page, query.limit, total),
    summary,
  };
};

/** A buyer may review a product once one of their orders containing it is delivered. */
const hasDeliveredPurchase = async (buyerId: string, productId: string) =>
  (await prisma.orderItem.count({
    where: { productId, order: { buyerId }, subOrder: { status: "DELIVERED" } },
  })) > 0;

export const reviewEligibility = async (buyerId: string, productId: string): Promise<ReviewEligibility> => {
  const [canReview, review] = await Promise.all([
    hasDeliveredPurchase(buyerId, productId),
    prisma.review.findUnique({
      where: { productId_buyerId: { productId, buyerId } },
      include: reviewInclude,
    }),
  ]);
  return { canReview, review: review ? withHidden(review) : null };
};

/** Creates or edits the buyer's review. Editing keeps an admin's hide in place. */
export const upsertReview = async (buyerId: string, input: ReviewInput) => {
  const product = await prisma.product.findUnique({ where: { id: input.productId }, select: { id: true } });
  if (!product) throw new NotFoundError("Product not found");
  if (!(await hasDeliveredPurchase(buyerId, product.id))) {
    throw new ForbiddenError("You can review a product once your order with it has been delivered");
  }
  const data = { rating: input.rating, title: input.title ?? null, body: input.body };
  return prisma.$transaction(async (tx) => {
    const existing = await tx.review.findUnique({
      where: { productId_buyerId: { productId: product.id, buyerId } },
      select: { id: true },
    });
    const review = await tx.review.upsert({
      where: { productId_buyerId: { productId: product.id, buyerId } },
      create: { ...data, productId: product.id, buyerId },
      update: data,
      include: reviewInclude,
    });
    await refreshProductRating(tx, product.id);
    return { review: withHidden(review), created: !existing };
  });
};

export const deleteReview = async (buyerId: string, productId: string) => {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.review.deleteMany({ where: { productId, buyerId } });
    if (count === 0) throw new NotFoundError("Review not found");
    await refreshProductRating(tx, productId);
  });
};

/** Everything the buyer has received, newest delivery first, with their review if any. */
export const listReviewablePurchases = async (buyerId: string): Promise<ReviewablePurchase[]> => {
  const items = await prisma.orderItem.findMany({
    where: { order: { buyerId }, subOrder: { status: "DELIVERED" } },
    orderBy: { order: { updatedAt: "desc" } },
    take: 300,
    select: {
      productId: true,
      productName: true,
      order: { select: { updatedAt: true } },
      product: {
        select: {
          slug: true,
          active: true,
          flagged: true,
          supplier: { select: { suspended: true } },
          images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });
  const seen = new Map<string, (typeof items)[number]>();
  for (const item of items) if (!seen.has(item.productId)) seen.set(item.productId, item);
  const reviews = await prisma.review.findMany({
    where: { buyerId, productId: { in: [...seen.keys()] } },
    include: reviewInclude,
  });
  const reviewBy = new Map(reviews.map((r) => [r.productId, r]));
  return [...seen.values()].map((item) => {
    const available = item.product.active && !item.product.flagged && !item.product.supplier.suspended;
    const review = reviewBy.get(item.productId);
    return {
      product: {
        id: item.productId,
        name: item.productName,
        slug: available ? item.product.slug : null,
        coverImage: item.product.images[0]?.url ?? null,
        available,
      },
      deliveredAt: item.order.updatedAt.toISOString(),
      review: review ? withHidden(review) : null,
    };
  });
};

/** Recent 4-5 star reviews with some substance, for the home page. */
export const featuredReviews = async (take = 6): Promise<FeaturedReview[]> => {
  const rows = await prisma.review.findMany({
    where: { hidden: false, rating: { gte: 4 }, product: visibleProductWhere },
    orderBy: [{ rating: "desc" }, { createdAt: "desc" }],
    take: take * 3,
    include: { ...reviewInclude, product: { select: { name: true, slug: true } } },
  });
  // Prefer written-out reviews, one per product.
  const picked: FeaturedReview[] = [];
  const products = new Set<string>();
  for (const r of rows.sort((a, b) => b.body.length - a.body.length)) {
    if (products.has(r.product.slug)) continue;
    products.add(r.product.slug);
    picked.push({ ...toReviewView(r), product: r.product });
    if (picked.length === take) break;
  }
  return picked;
};

// ── Admin moderation ─────────────────────────────────────────────────────

export const listReviewsForAdmin = async (query: AdminReviewListQuery): Promise<Paginated<AdminReviewView>> => {
  const where: Prisma.ReviewWhereInput = {
    ...(query.hidden ? { hidden: query.hidden === "true" } : {}),
    ...(query.search
      ? {
          OR: [
            { body: { contains: query.search, mode: "insensitive" } },
            { title: { contains: query.search, mode: "insensitive" } },
            { product: { name: { contains: query.search, mode: "insensitive" } } },
            { buyer: { email: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: {
        buyer: { select: { id: true, name: true, email: true } },
        product: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.review.count({ where }),
  ]);
  return {
    data: rows.map((r) => ({ ...toReviewView(r), hidden: r.hidden, product: r.product, buyer: r.buyer })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const setReviewHidden = async (id: string, hidden: boolean) =>
  prisma.$transaction(async (tx) => {
    const review = await tx.review.findUnique({ where: { id }, select: { id: true, productId: true, hidden: true } });
    if (!review) throw new NotFoundError("Review not found");
    if (review.hidden === hidden) return { review, changed: false };
    const updated = await tx.review.update({ where: { id }, data: { hidden }, select: { id: true, productId: true, hidden: true } });
    await refreshProductRating(tx, review.productId);
    return { review: updated, changed: true };
  });
