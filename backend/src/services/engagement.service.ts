import type { Prisma } from "../generated/prisma/client.js";
import type {
  ContactInput,
  ContactListQuery,
  ContactMessageView,
  Paginated,
  TrackedOrder,
  TrackOrderInput,
  WishlistEntry,
} from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { NotFoundError } from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { productCardInclude, toProductCard, visibleProductWhere } from "./serializers.js";

// ── Wishlist ─────────────────────────────────────────────────────────────

/** Saved products are capped so one account can't grow the table without bound. */
export const WISHLIST_LIMIT = 200;

export const listWishlist = async (buyerId: string): Promise<WishlistEntry[]> => {
  const rows = await prisma.wishlistItem.findMany({
    where: { buyerId },
    orderBy: { createdAt: "desc" },
    take: WISHLIST_LIMIT,
    include: {
      product: {
        include: {
          ...productCardInclude,
          supplier: { select: { suspended: true, supplierProfile: { select: { storeName: true, storeSlug: true } } } },
        },
      },
    },
  });
  return rows.map((r) => ({
    addedAt: r.createdAt.toISOString(),
    product: {
      ...toProductCard(r.product),
      available: r.product.active && !r.product.flagged && !r.product.supplier.suspended,
    },
  }));
};

export const wishlistProductIds = async (buyerId: string): Promise<string[]> =>
  (
    await prisma.wishlistItem.findMany({
      where: { buyerId },
      select: { productId: true },
      take: WISHLIST_LIMIT,
    })
  ).map((r) => r.productId);

/** Idempotent: saving twice is fine. Only products a shopper can see can be saved. */
export const addToWishlist = async (buyerId: string, productId: string) => {
  const product = await prisma.product.findFirst({ where: { id: productId, ...visibleProductWhere }, select: { id: true } });
  if (!product) throw new NotFoundError("Product not found");
  const existing = await prisma.wishlistItem.findUnique({
    where: { buyerId_productId: { buyerId, productId } },
    select: { id: true },
  });
  if (existing) return;
  if ((await prisma.wishlistItem.count({ where: { buyerId } })) >= WISHLIST_LIMIT) {
    // Drop the oldest entry rather than refusing: a full list shouldn't block saving.
    const oldest = await prisma.wishlistItem.findFirst({ where: { buyerId }, orderBy: { createdAt: "asc" }, select: { id: true } });
    if (oldest) await prisma.wishlistItem.delete({ where: { id: oldest.id } });
  }
  await prisma.wishlistItem.upsert({
    where: { buyerId_productId: { buyerId, productId } },
    create: { buyerId, productId },
    update: {},
  });
};

export const removeFromWishlist = async (buyerId: string, productId: string) => {
  await prisma.wishlistItem.deleteMany({ where: { buyerId, productId } });
};

// ── Contact ──────────────────────────────────────────────────────────────

const toContactView = (m: Prisma.ContactMessageGetPayload<object>): ContactMessageView => ({
  id: m.id,
  name: m.name,
  email: m.email,
  subject: m.subject,
  message: m.message,
  resolved: m.resolved,
  createdAt: m.createdAt.toISOString(),
  fromAccount: m.userId !== null,
});

export const createContactMessage = async (input: ContactInput, userId: string | null, ipAddress: string | null) =>
  prisma.contactMessage.create({ data: { ...input, userId, ipAddress }, select: { id: true } });

export const listContactMessages = async (query: ContactListQuery): Promise<Paginated<ContactMessageView> & { openCount: number }> => {
  const where: Prisma.ContactMessageWhereInput = query.resolved ? { resolved: query.resolved === "true" } : {};
  const [rows, total, openCount] = await prisma.$transaction([
    prisma.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, ...paginate(query.page, query.limit) }),
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.count({ where: { resolved: false } }),
  ]);
  return { data: rows.map(toContactView), pagination: paginationMeta(query.page, query.limit, total), openCount };
};

export const setContactResolved = async (id: string, resolved: boolean) => {
  const existing = await prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new NotFoundError("Message not found");
  return toContactView(await prisma.contactMessage.update({ where: { id }, data: { resolved } }));
};

// ── Public order tracking ────────────────────────────────────────────────

/**
 * Looks an order up by number and the buyer's email. Both must match, and a
 * mismatch is the same 404 as an unknown number, so neither can be probed.
 * Returns no address, payment or buyer details.
 */
export const trackOrder = async (input: TrackOrderInput): Promise<TrackedOrder> => {
  const order = await prisma.order.findUnique({
    where: { orderNumber: input.orderNumber },
    include: {
      buyer: { select: { email: true } },
      items: {
        orderBy: { productName: "asc" },
        include: {
          subOrder: { select: { status: true } },
          product: {
            select: {
              slug: true,
              active: true,
              flagged: true,
              images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
            },
          },
        },
      },
      statusHistory: { orderBy: { createdAt: "asc" }, select: { status: true, createdAt: true } },
    },
  });
  if (!order || order.buyer.email.toLowerCase() !== input.email.toLowerCase()) {
    throw new NotFoundError("We couldn't find an order with that number and email");
  }
  const stores = new Map(
    (
      await prisma.supplierProfile.findMany({
        where: { userId: { in: [...new Set(order.items.map((i) => i.supplierId))] } },
        select: { userId: true, storeName: true },
      })
    ).map((p) => [p.userId, p.storeName]),
  );
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    itemCount: order.items.reduce((n, i) => n + i.quantity, 0),
    items: order.items.map((i) => ({
      productName: i.productName,
      productSlug: i.product.active && !i.product.flagged ? i.product.slug : null,
      imageUrl: i.product.images[0]?.url ?? null,
      quantity: i.quantity,
      storeName: stores.get(i.supplierId) ?? null,
      shippedAt: i.shippedAt?.toISOString() ?? null,
      trackingNumber: i.trackingNumber,
      status: i.subOrder.status,
    })),
    timeline: order.statusHistory.map((h) => ({ status: h.status, createdAt: h.createdAt.toISOString() })),
  };
};
