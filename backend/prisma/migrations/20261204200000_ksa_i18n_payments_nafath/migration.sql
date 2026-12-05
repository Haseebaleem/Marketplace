-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('en', 'ar');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "NafathPurpose" AS ENUM ('LOGIN', 'VERIFY');

-- CreateEnum
CREATE TYPE "NafathStatus" AS ENUM ('WAITING', 'COMPLETED', 'REJECTED', 'EXPIRED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'SAR';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "identityVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "locale" "Locale" NOT NULL DEFAULT 'ar',
ADD COLUMN     "nationalIdHash" TEXT,
ADD COLUMN     "nationalIdLast4" TEXT,
ADD COLUMN     "verifiedNameAr" TEXT,
ADD COLUMN     "verifiedNameEn" TEXT;

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerRef" TEXT NOT NULL,
    "paymentId" TEXT,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "checkoutUrl" TEXT,
    "failureNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NafathRequest" (
    "id" TEXT NOT NULL,
    "purpose" "NafathPurpose" NOT NULL,
    "userId" TEXT,
    "nationalIdHash" TEXT NOT NULL,
    "nationalIdLast4" TEXT NOT NULL,
    "transId" TEXT NOT NULL,
    "random" TEXT NOT NULL,
    "status" "NafathStatus" NOT NULL DEFAULT 'WAITING',
    "personNameAr" TEXT,
    "personNameEn" TEXT,
    "consumedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NafathRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_providerRef_key" ON "Payment"("providerRef");

-- CreateIndex
CREATE INDEX "Payment_orderId_createdAt_idx" ON "Payment"("orderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NafathRequest_transId_key" ON "NafathRequest"("transId");

-- CreateIndex
CREATE INDEX "NafathRequest_nationalIdHash_createdAt_idx" ON "NafathRequest"("nationalIdHash", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_nationalIdHash_key" ON "User"("nationalIdHash");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NafathRequest" ADD CONSTRAINT "NafathRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Accounts made before languages existed signed up in English: keep their emails in English.
UPDATE "User" SET "locale" = 'en';
