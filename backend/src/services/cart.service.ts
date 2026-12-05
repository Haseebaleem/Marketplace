import type {
  CartItemIssue,
  CartItemView,
  CartView,
} from "@marketplace/shared";
import { MAX_CART_QUANTITY, fromCents, toCents } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import {
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from "../utils/errors.js";
import {
  productCardInclude,
  toProductCard,
  type ProductWithCard,
} from "./serializers.js";

const issueFor = (
  product: ProductWithCard,
  quantity: number,
): CartItemIssue | null => {
  if (product.supplier.suspended) return "SUPPLIER_SUSPENDED";
  if (!product.active || product.flagged) return "UNAVAILABLE";
  if (product.stock === 0) return "OUT_OF_STOCK";
  if (quantity > product.stock) return "INSUFFICIENT_STOCK";
  return null;
};

const ISSUE_MESSAGES: Record<CartItemIssue, string> = {
  SUPPLIER_SUSPENDED: "This seller is currently unavailable",
  UNAVAILABLE: "This product is no longer available",
  OUT_OF_STOCK: "This product is out of stock",
  INSUFFICIENT_STOCK: "Not enough stock for the requested quantity",
};

export const getCart = async (buyerId: string): Promise<CartView> => {
  const rows = await prisma.cartItem.findMany({
    where: { buyerId },
    orderBy: { createdAt: "asc" },
    include: { product: { include: productCardInclude } },
  });

  let subtotalCents = 0;
  let itemCount = 0;
  const items: CartItemView[] = rows.map((row) => {
    const issue = issueFor(row.product, row.quantity);
    const lineCents = toCents(row.product.price.toFixed(2)) * row.quantity;
    if (!issue) {
      subtotalCents += lineCents;
      itemCount += row.quantity;
    }
    return {
      id: row.id,
      productId: row.productId,
      quantity: row.quantity,
      lineTotal: fromCents(lineCents),
      issue,
      product: { ...toProductCard(row.product), active: row.product.active },
    };
  });

  return {
    items,
    itemCount,
    subtotal: fromCents(subtotalCents),
    hasIssues: items.some((i) => i.issue !== null),
  };
};

/**
 * Loads a product and asserts it can be bought in `quantity`. Throws a
 * descriptive error otherwise. Used by add + update.
 */
const assertPurchasable = async (productId: string, quantity: number) => {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: productCardInclude,
  });
  if (!product) {
    throw new NotFoundError("Product not found");
  }
  const issue = issueFor(product, quantity);
  if (issue === "OUT_OF_STOCK" || issue === "INSUFFICIENT_STOCK") {
    throw new InsufficientStockError(
      product.stock === 0
        ? `"${product.name}" is out of stock`
        : `Only ${product.stock} of "${product.name}" available`,
      [{ field: "quantity", message: `Available: ${product.stock}` }],
    );
  }
  if (issue) {
    throw new ValidationError(ISSUE_MESSAGES[issue]);
  }
  return product;
};

export const addToCart = async (
  buyerId: string,
  productId: string,
  quantity: number,
): Promise<CartView> => {
  const existing = await prisma.cartItem.findUnique({
    where: { buyerId_productId: { buyerId, productId } },
    select: { quantity: true },
  });
  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  if (nextQuantity > MAX_CART_QUANTITY) {
    throw new ValidationError(
      `You can have at most ${MAX_CART_QUANTITY} of one product in your cart`,
    );
  }
  await assertPurchasable(productId, nextQuantity);

  await prisma.cartItem.upsert({
    where: { buyerId_productId: { buyerId, productId } },
    create: { buyerId, productId, quantity },
    update: { quantity: nextQuantity },
  });
  return getCart(buyerId);
};

export const updateCartItem = async (
  buyerId: string,
  productId: string,
  quantity: number,
): Promise<CartView> => {
  const existing = await prisma.cartItem.findUnique({
    where: { buyerId_productId: { buyerId, productId } },
    select: { id: true },
  });
  if (!existing) {
    throw new NotFoundError("This product is not in your cart");
  }
  await assertPurchasable(productId, quantity);
  await prisma.cartItem.update({
    where: { id: existing.id },
    data: { quantity },
  });
  return getCart(buyerId);
};

export const removeCartItem = async (
  buyerId: string,
  productId: string,
): Promise<CartView> => {
  await prisma.cartItem.deleteMany({ where: { buyerId, productId } });
  return getCart(buyerId);
};

export const clearCart = async (buyerId: string): Promise<CartView> => {
  await prisma.cartItem.deleteMany({ where: { buyerId } });
  return getCart(buyerId);
};
