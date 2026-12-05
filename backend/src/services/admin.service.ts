import { Prisma } from "../generated/prisma/client.js";
import type {
  AdminCategoryRow,
  AdminDashboard,
  AdminProductListQuery,
  AdminProductRow,
  AdminUserListQuery,
  AdminUserRow,
  AuditLogQuery,
  AuditLogRow,
  CategoryCreateInput,
  CategoryUpdateInput,
  OrderStatus,
  Paginated,
} from "@marketplace/shared";
import { orderStatusSchema } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../utils/errors.js";
import { paginate, paginationMeta } from "../utils/pagination.js";
import { slugify, uniqueSlug } from "../utils/slug.js";

// ──────────────────────────────────────────────────────────────────────────
// Dashboard
// ──────────────────────────────────────────────────────────────────────────

const REVENUE_SQL_STATUSES = Prisma.sql`('PAID','PROCESSING','SHIPPED','DELIVERED')`;

export const getAdminDashboard = async (): Promise<AdminDashboard> => {
  const [
    roleCounts,
    suspended,
    productTotal,
    productActive,
    productFlagged,
    statusCounts,
    revenueTotals,
    revenueByDay,
    topSuppliers,
  ] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.count({ where: { suspended: true } }),
    prisma.product.count(),
    prisma.product.count({ where: { active: true, flagged: false } }),
    prisma.product.count({ where: { flagged: true } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    // Revenue counts each store's part on its own: a store that cancelled
    // its part doesn't count, even when the rest of the order went ahead.
    prisma.$queryRaw<Array<{ all_time: string | null; last_30: string | null; commission_all: string | null; commission_30: string | null }>>`
      SELECT
        COALESCE(SUM(s."subtotal"), 0)::text AS all_time,
        COALESCE(SUM(s."subtotal") FILTER (WHERE s."createdAt" >= NOW() - INTERVAL '30 days'), 0)::text AS last_30,
        COALESCE(SUM(s."commissionAmount"), 0)::text AS commission_all,
        COALESCE(SUM(s."commissionAmount") FILTER (WHERE s."createdAt" >= NOW() - INTERVAL '30 days'), 0)::text AS commission_30
      FROM "SubOrder" s
      WHERE s."status"::text IN ${REVENUE_SQL_STATUSES}
    `,
    // One row per day for the last 30 days, zero-filled so the chart has no gaps.
    // Days are formatted in SQL (in the database's time zone) — converting a
    // midnight timestamp through JS Date would shift it to the previous day
    // for any zone east of UTC.
    prisma.$queryRaw<Array<{ day: string; revenue: string; orders: bigint }>>`
      WITH days AS (
        SELECT generate_series(
          date_trunc('day', NOW()) - INTERVAL '29 days',
          date_trunc('day', NOW()),
          INTERVAL '1 day'
        ) AS day
      ),
      paid AS (
        SELECT date_trunc('day', s."createdAt") AS day,
               s."orderId" AS "id",
               SUM(s."subtotal") AS amount
        FROM "SubOrder" s
        WHERE s."status"::text IN ${REVENUE_SQL_STATUSES}
          AND s."createdAt" >= date_trunc('day', NOW()) - INTERVAL '29 days'
        GROUP BY 1, 2
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
             COALESCE(SUM(p.amount), 0)::text AS revenue,
             COUNT(p."id") AS orders
      FROM days d
      LEFT JOIN paid p ON p.day = d.day
      GROUP BY d.day
      ORDER BY d.day
    `,
    prisma.$queryRaw<Array<{ supplierId: string; storeName: string | null; revenue: string; units: bigint }>>`
      SELECT oi."supplierId",
             sp."storeName",
             SUM(oi."productPrice" * oi."quantity")::text AS revenue,
             SUM(oi."quantity") AS units
      FROM "OrderItem" oi
      JOIN "SubOrder" s ON s."id" = oi."subOrderId"
      LEFT JOIN "SupplierProfile" sp ON sp."userId" = oi."supplierId"
      WHERE s."status"::text IN ${REVENUE_SQL_STATUSES}
      GROUP BY oi."supplierId", sp."storeName"
      ORDER BY SUM(oi."productPrice" * oi."quantity") DESC
      LIMIT 5
    `,
  ]);

  const roleCount = (role: string) =>
    roleCounts.find((r) => r.role === role)?._count._all ?? 0;

  const byStatus = Object.fromEntries(
    orderStatusSchema.options.map((s) => [s, 0]),
  ) as Record<OrderStatus, number>;
  for (const row of statusCounts) byStatus[row.status] = row._count._all;

  const totals = revenueTotals[0];
  return {
    users: {
      total: roleCounts.reduce((n, r) => n + r._count._all, 0),
      buyers: roleCount("BUYER"),
      suppliers: roleCount("SUPPLIER"),
      admins: roleCount("ADMIN"),
      suspended,
    },
    products: { total: productTotal, active: productActive, flagged: productFlagged },
    orders: {
      total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
    },
    revenue: {
      allTime: Number(totals?.all_time ?? 0).toFixed(2),
      last30Days: Number(totals?.last_30 ?? 0).toFixed(2),
    },
    commission: {
      allTime: Number(totals?.commission_all ?? 0).toFixed(2),
      last30Days: Number(totals?.commission_30 ?? 0).toFixed(2),
      rate: env.COMMISSION_RATE.toFixed(4),
    },
    revenueByDay: revenueByDay.map((r) => ({
      date: r.day,
      revenue: Number(r.revenue).toFixed(2),
      orders: Number(r.orders),
    })),
    topSuppliers: topSuppliers.map((s) => ({
      supplierId: s.supplierId,
      storeName: s.storeName ?? "(deleted store)",
      revenue: Number(s.revenue).toFixed(2),
      unitsSold: Number(s.units),
    })),
  };
};

// ──────────────────────────────────────────────────────────────────────────
// Users
// ──────────────────────────────────────────────────────────────────────────

export const listUsers = async (
  query: AdminUserListQuery,
): Promise<Paginated<AdminUserRow>> => {
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.suspended !== undefined ? { suspended: query.suspended } : {}),
    ...(query.search
      ? {
          OR: [
            { email: { contains: query.search, mode: "insensitive" } },
            { name: { contains: query.search, mode: "insensitive" } },
            {
              supplierProfile: {
                storeName: { contains: query.search, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: {
        supplierProfile: { select: { storeName: true } },
        _count: { select: { products: true, orders: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);
  return {
    data: rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      suspended: u.suspended,
      createdAt: u.createdAt.toISOString(),
      storeName: u.supplierProfile?.storeName ?? null,
      productCount: u._count.products,
      orderCount: u._count.orders,
      identityVerified: u.identityVerifiedAt !== null,
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const setUserSuspended = async (
  adminId: string,
  userId: string,
  suspended: boolean,
) => {
  if (adminId === userId) {
    throw new ForbiddenError("You cannot suspend your own account");
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("User not found");
  if (user.role === "ADMIN") {
    throw new ForbiddenError("Admin accounts cannot be suspended here");
  }
  if (user.suspended === suspended) {
    return { user, changed: false };
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { suspended },
  });
  return { user: updated, changed: true };
};

// ──────────────────────────────────────────────────────────────────────────
// Products (moderation)
// ──────────────────────────────────────────────────────────────────────────

export const listProductsForAdmin = async (
  query: AdminProductListQuery,
): Promise<Paginated<AdminProductRow>> => {
  const where: Prisma.ProductWhereInput = {
    ...(query.flagged !== undefined ? { flagged: query.flagged } : {}),
    ...(query.active !== undefined ? { active: query.active } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            {
              supplier: {
                supplierProfile: {
                  storeName: { contains: query.search, mode: "insensitive" },
                },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: [{ flagged: "desc" }, { createdAt: "desc" }],
      ...paginate(query.page, query.limit),
      include: {
        images: { orderBy: { order: "asc" }, take: 1, select: { url: true } },
        category: { select: { id: true, name: true, slug: true } },
        supplier: {
          select: {
            id: true,
            name: true,
            suspended: true,
            supplierProfile: { select: { storeName: true } },
          },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);
  return {
    data: rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: p.price.toFixed(2),
      stock: p.stock,
      active: p.active,
      flagged: p.flagged,
      flagReason: p.flagReason,
      coverImage: p.images[0]?.url ?? null,
      createdAt: p.createdAt.toISOString(),
      category: p.category,
      supplier: {
        id: p.supplier.id,
        name: p.supplier.name,
        storeName: p.supplier.supplierProfile?.storeName ?? null,
        suspended: p.supplier.suspended,
      },
    })),
    pagination: paginationMeta(query.page, query.limit, total),
  };
};

export const setProductFlag = async (
  productId: string,
  flagged: boolean,
  reason: string | null,
) => {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new NotFoundError("Product not found");
  const updated = await prisma.product.update({
    where: { id: productId },
    data: { flagged, flagReason: flagged ? reason : null },
  });
  if (flagged) {
    // A flagged product can't be bought — drop it from every cart now rather
    // than surprising buyers at checkout.
    await prisma.cartItem.deleteMany({ where: { productId } });
  }
  return updated;
};

// ──────────────────────────────────────────────────────────────────────────
// Categories
// ──────────────────────────────────────────────────────────────────────────

export const listCategoriesForAdmin = async (): Promise<AdminCategoryRow[]> => {
  const rows = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true, children: true } } },
  });
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    productCount: c._count.products,
    childCount: c._count.children,
  }));
};

const assertParentValid = async (categoryId: string | null, parentId: string) => {
  if (categoryId === parentId) {
    throw new ValidationError("A category cannot be its own parent");
  }
  const all = await prisma.category.findMany({ select: { id: true, parentId: true } });
  const byId = new Map(all.map((c) => [c.id, c.parentId]));
  if (!byId.has(parentId)) {
    throw new ValidationError("Parent category does not exist", [
      { field: "parentId", message: "Parent category does not exist" },
    ]);
  }
  // Walk up from the new parent; hitting the category itself means a cycle.
  let cursor: string | null | undefined = parentId;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    if (cursor === categoryId) {
      throw new ValidationError("That would make a category its own ancestor");
    }
    seen.add(cursor);
    cursor = byId.get(cursor);
  }
};

const slugTaken = async (candidate: string) =>
  Boolean(await prisma.category.findUnique({ where: { slug: candidate }, select: { id: true } }));

export const createCategory = async (input: CategoryCreateInput) => {
  if (input.parentId) await assertParentValid(null, input.parentId);
  const slug = await uniqueSlug(input.name, slugTaken);
  return prisma.category.create({
    data: { name: input.name, slug, parentId: input.parentId ?? null },
  });
};

export const updateCategory = async (id: string, input: CategoryUpdateInput) => {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Category not found");
  const data: Prisma.CategoryUncheckedUpdateInput = {};
  const changed: string[] = [];
  if (input.name !== undefined && input.name !== existing.name) {
    data.name = input.name;
    // Keep the slug in sync with the name unless that slug is taken.
    if (slugify(input.name) !== existing.slug) {
      data.slug = await uniqueSlug(input.name, slugTaken);
    }
    changed.push("name");
  }
  if (input.parentId !== undefined && input.parentId !== existing.parentId) {
    if (input.parentId) await assertParentValid(id, input.parentId);
    data.parentId = input.parentId;
    changed.push("parentId");
  }
  if (changed.length === 0) return { category: existing, changed };
  const category = await prisma.category.update({ where: { id }, data });
  return { category, changed };
};

export const deleteCategory = async (id: string) => {
  const existing = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true, children: true } } },
  });
  if (!existing) throw new NotFoundError("Category not found");
  if (existing._count.children > 0) {
    throw new ConflictError("Move or delete this category's subcategories first");
  }
  if (existing._count.products > 0) {
    throw new ConflictError(
      `${existing._count.products} product(s) use this category — reassign them first`,
    );
  }
  await prisma.category.delete({ where: { id } });
  return existing;
};

// ──────────────────────────────────────────────────────────────────────────
// Audit logs
// ──────────────────────────────────────────────────────────────────────────

export const listAuditLogs = async (
  query: AuditLogQuery,
): Promise<Paginated<AuditLogRow> & { actions: string[] }> => {
  const where: Prisma.AuditLogWhereInput = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.entityId ? { entityId: query.entityId } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
  };
  const [rows, total, actions] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginate(query.page, query.limit),
      include: { user: { select: { id: true, name: true, email: true, role: true } } },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
  ]);
  return {
    data: rows.map((r) => ({
      id: r.id,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      metadata: r.metadata,
      ipAddress: r.ipAddress,
      createdAt: r.createdAt.toISOString(),
      user: r.user,
    })),
    pagination: paginationMeta(query.page, query.limit, total),
    actions: actions.map((a) => a.action),
  };
};
