import bcrypt from "bcryptjs";
import sharp from "sharp";
import request from "supertest";
import type { Role } from "@marketplace/shared";
import { createApp } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";
import { signToken } from "../src/utils/jwt.js";
import { ensureDirs } from "../src/utils/images.js";

export const app = createApp();
export const api = () => request(app);
export { prisma };

const TABLES = [
  "NafathRequest",
  "Payment",
  "ContactMessage",
  "WishlistItem",
  "Review",
  "AuditLog",
  "EmailQueue",
  "Invoice",
  "OrderStatusHistory",
  "SubOrder",
  "Payout",
  "OrderItem",
  "Order",
  "CartItem",
  "ProductImage",
  "Product",
  "Category",
  "SupplierProfile",
  "BuyerProfile",
  "User",
];

/** Wipes every table and re-creates a small category tree. */
export const resetDb = async () => {
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`,
  );
  await ensureDirs();
  const electronics = await prisma.category.create({
    data: { name: "Electronics", slug: "electronics" },
  });
  const phones = await prisma.category.create({
    data: { name: "Phones", slug: "phones", parentId: electronics.id },
  });
  const books = await prisma.category.create({ data: { name: "Books", slug: "books" } });
  return { electronics, phones, books };
};

export const PASSWORD = "Password123";
let passwordHash: string | null = null;
let counter = 0;

export interface TestUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  token: string;
  auth: { Authorization: string };
}

export const createUser = async (
  role: Role,
  overrides: { email?: string; name?: string; storeName?: string; suspended?: boolean; verified?: boolean; locale?: "en" | "ar" } = {},
): Promise<TestUser> => {
  passwordHash ??= await bcrypt.hash(PASSWORD, 8);
  counter += 1;
  const email = overrides.email ?? `${role.toLowerCase()}${counter}@test.local`;
  const name = overrides.name ?? `${role} ${counter}`;
  const storeName = overrides.storeName ?? `Store ${counter}`;
  const user = await prisma.user.create({
    data: {
      email,
      name,
      role,
      password: passwordHash,
      suspended: overrides.suspended ?? false,
      // English, so assertions on email text read naturally; Arabic is covered in ksa.test.ts.
      locale: overrides.locale ?? "en",
      // Sellers are Nafath-verified unless a test says otherwise.
      identityVerifiedAt: (overrides.verified ?? role === "SUPPLIER") ? new Date() : null,
      ...(role === "SUPPLIER"
        ? {
            supplierProfile: {
              create: {
                storeName,
                storeSlug: `${storeName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${counter}`,
              },
            },
          }
        : role === "BUYER"
          ? { buyerProfile: { create: {} } }
          : {}),
    },
  });
  const token = signToken({ sub: user.id, role: user.role, ver: user.tokenVersion });
  return { id: user.id, email, name, role, token, auth: { Authorization: `Bearer ${token}` } };
};

export const createProduct = async (
  supplierId: string,
  categoryId: string,
  overrides: Partial<{
    name: string;
    price: number;
    stock: number;
    active: boolean;
    flagged: boolean;
    description: string;
  }> = {},
) => {
  counter += 1;
  const name = overrides.name ?? `Product ${counter}`;
  return prisma.product.create({
    data: {
      supplierId,
      categoryId,
      name,
      slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${counter}`,
      description: overrides.description ?? "A perfectly fine test product.",
      price: overrides.price ?? 10,
      stock: overrides.stock ?? 10,
      active: overrides.active ?? true,
      flagged: overrides.flagged ?? false,
      images: { create: [{ url: `/uploads/products/fake-${counter}.webp`, order: 0 }] },
    },
  });
};

export const ADDRESS = {
  fullName: "Test Buyer",
  phone: "+1 555 0100",
  line1: "1 Test Street",
  city: "Testville",
  postalCode: "12345",
  country: "Testland",
};

export const CARD = { cardNumber: "4242 4242 4242 4242", expiry: "12/30", cvc: "123" };
export const DECLINE_CARD = { cardNumber: "4000000000000002", expiry: "12/30", cvc: "123" };

/** Adds lines to a buyer's cart and checks out; returns the order JSON. */
export const placeOrder = async (
  buyer: TestUser,
  lines: Array<{ productId: string; quantity: number }>,
) => {
  for (const line of lines) {
    const res = await api().post("/api/v1/cart/items").set(buyer.auth).send(line);
    if (res.status !== 201) throw new Error(`add to cart failed: ${JSON.stringify(res.body)}`);
  }
  const res = await api()
    .post("/api/v1/orders/checkout")
    .set(buyer.auth)
    .send({ shippingAddress: ADDRESS });
  if (res.status !== 201) throw new Error(`checkout failed: ${JSON.stringify(res.body)}`);
  return res.body.order as {
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: string;
    items: Array<{ id: string; supplierId: string; productId: string; quantity: number }>;
    subOrders: Array<{ id: string; number: string; supplierId: string; status: string; subtotal: string; commission: unknown }>;
  };
};

export const imageBuffer = (format: "jpeg" | "png" | "webp" = "jpeg") =>
  sharp({
    create: { width: 400, height: 300, channels: 3, background: { r: 120, g: 80, b: 200 } },
  })
    [format]()
    .toBuffer();

export const productStock = async (id: string) =>
  (await prisma.product.findUniqueOrThrow({ where: { id }, select: { stock: true } })).stock;
