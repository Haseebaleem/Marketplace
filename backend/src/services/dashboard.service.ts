import type { OrderStatus, SupplierEarnings } from "@marketplace/shared";
import { REVENUE_STATUSES, fromCents, toCents } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

interface Money {
  subtotal: { toFixed: (d: number) => string };
  commissionAmount: { toFixed: (d: number) => string };
  payoutAmount: { toFixed: (d: number) => string };
}

const cents = (d: { toFixed: (d: number) => string }) => toCents(d.toFixed(2));

const totals = (rows: Money[]) => ({
  gross: fromCents(rows.reduce((n, r) => n + cents(r.subtotal), 0)),
  commission: fromCents(rows.reduce((n, r) => n + cents(r.commissionAmount), 0)),
  payout: fromCents(rows.reduce((n, r) => n + cents(r.payoutAmount), 0)),
});

/** Paid but still on its way: counts as pending earnings. */
const IN_FLIGHT: readonly OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED"];

/** A seller's store at a glance. Everything is counted from their sub-orders. */
export const getSupplierDashboard = async (supplierId: string) => {
  const since = new Date(Date.now() - THIRTY_DAYS_MS);
  const [totalProducts, activeProducts, totalOrders, pendingShipments, revenueRows, recent] = await Promise.all([
    prisma.product.count({ where: { supplierId } }),
    prisma.product.count({ where: { supplierId, active: true } }),
    prisma.subOrder.count({ where: { supplierId } }),
    // Paid parts waiting on this seller, whether or not they started preparing.
    prisma.subOrder.count({ where: { supplierId, status: { in: ["PAID", "PROCESSING"] } } }),
    prisma.subOrder.findMany({
      where: { supplierId, status: { in: [...REVENUE_STATUSES] } },
      select: { status: true, subtotal: true, commissionAmount: true, payoutAmount: true, createdAt: true },
    }),
    prisma.subOrder.findMany({
      where: { supplierId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        items: { select: { id: true, productName: true, quantity: true, productPrice: true, shippedAt: true } },
      },
    }),
  ]);

  const earnings: SupplierEarnings = {
    commissionRate: env.COMMISSION_RATE.toFixed(4),
    earned: totals(revenueRows.filter((r) => r.status === "DELIVERED")),
    pending: totals(revenueRows.filter((r) => IN_FLIGHT.includes(r.status))),
  };

  return {
    totalProducts,
    activeProducts,
    totalOrders,
    pendingShipments,
    revenue: {
      allTime: totals(revenueRows).gross,
      last30Days: totals(revenueRows.filter((r) => r.createdAt >= since)).gross,
    },
    earnings,
    recentOrders: recent.map((s) => ({
      id: s.orderId,
      orderNumber: s.number,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
      items: s.items.map((i) => ({
        id: i.id,
        productName: i.productName,
        quantity: i.quantity,
        productPrice: i.productPrice.toString(),
        shippedAt: i.shippedAt?.toISOString() ?? null,
      })),
    })),
  };
};
