-- Sub-orders: one per store on every order, with the platform commission.

-- AlterTable
ALTER TABLE "OrderStatusHistory" ADD COLUMN     "subOrderId" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "refundedAmount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "SubOrder" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "subtotal" DECIMAL(10,2) NOT NULL,
    "commissionRate" DECIMAL(5,4) NOT NULL,
    "commissionAmount" DECIMAL(10,2) NOT NULL,
    "payoutAmount" DECIMAL(10,2) NOT NULL,
    "trackingNumber" TEXT,
    "shippedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubOrder_pkey" PRIMARY KEY ("id")
);

-- Backfill: split every existing order by store. Orders placed before this
-- change use the 10% launch commission. A store whose items were all
-- shipped on a paid/processing order is SHIPPED; the others are still PAID.
INSERT INTO "SubOrder" (
    "id", "number", "orderId", "supplierId", "status", "subtotal",
    "commissionRate", "commissionAmount", "payoutAmount", "trackingNumber",
    "shippedAt", "deliveredAt", "cancelledAt", "refundedAt", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    o."orderNumber" || '-' || ROW_NUMBER() OVER (PARTITION BY o."id" ORDER BY g."supplierId"),
    o."id",
    g."supplierId",
    CASE
        WHEN o."status" IN ('PAID', 'PROCESSING') AND g."allShipped" THEN 'SHIPPED'::"OrderStatus"
        WHEN o."status" IN ('PAID', 'PROCESSING') THEN 'PAID'::"OrderStatus"
        ELSE o."status"
    END,
    g."subtotal",
    0.1000,
    ROUND(g."subtotal" * 0.10, 2),
    g."subtotal" - ROUND(g."subtotal" * 0.10, 2),
    g."trackingNumber",
    g."shippedAt",
    CASE WHEN o."status" = 'DELIVERED' THEN o."updatedAt" END,
    CASE WHEN o."status" = 'CANCELLED' THEN o."updatedAt" END,
    CASE WHEN o."status" = 'REFUNDED' THEN o."updatedAt" END,
    o."createdAt",
    o."updatedAt"
FROM "Order" o
JOIN (
    SELECT
        "orderId",
        "supplierId",
        SUM("productPrice" * "quantity") AS "subtotal",
        BOOL_AND("shippedAt" IS NOT NULL) AS "allShipped",
        MAX("shippedAt") AS "shippedAt",
        MAX("trackingNumber") AS "trackingNumber"
    FROM "OrderItem"
    GROUP BY "orderId", "supplierId"
) g ON g."orderId" = o."id";

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "subOrderId" TEXT;

UPDATE "OrderItem" oi
SET "subOrderId" = s."id"
FROM "SubOrder" s
WHERE s."orderId" = oi."orderId" AND s."supplierId" = oi."supplierId";

ALTER TABLE "OrderItem" ALTER COLUMN "subOrderId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "SubOrder_number_key" ON "SubOrder"("number");

-- CreateIndex
CREATE INDEX "SubOrder_supplierId_createdAt_idx" ON "SubOrder"("supplierId", "createdAt");

-- CreateIndex
CREATE INDEX "SubOrder_status_idx" ON "SubOrder"("status");

-- CreateIndex
CREATE UNIQUE INDEX "SubOrder_orderId_supplierId_key" ON "SubOrder"("orderId", "supplierId");

-- CreateIndex
CREATE INDEX "OrderItem_subOrderId_idx" ON "OrderItem"("subOrderId");

-- AddForeignKey
ALTER TABLE "SubOrder" ADD CONSTRAINT "SubOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubOrder" ADD CONSTRAINT "SubOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_subOrderId_fkey" FOREIGN KEY ("subOrderId") REFERENCES "SubOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_subOrderId_fkey" FOREIGN KEY ("subOrderId") REFERENCES "SubOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
