import type { PaymentView } from "./ksa.js";
/**
 * Response shapes shared by the backend serialisers and the frontend API
 * client. Plain interfaces (not Zod) because the backend produces these —
 * there is nothing to validate at runtime on the way out.
 *
 * Money is always a decimal string ("12.50"), timestamps ISO-8601 strings.
 */
import type { Role, OrderStatus } from "./common.js";
import type { Address } from "./order.js";

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface StoreRef {
  storeName: string;
  storeSlug: string;
}

export interface ProductCard {
  id: string;
  name: string;
  slug: string;
  price: string;
  stock: number;
  coverImage: string | null;
  category: CategoryRef;
  store: StoreRef | null;
  /** Average of visible reviews, "0.00" when there are none. */
  ratingAvg: string;
  ratingCount: number;
  createdAt: string;
}

export interface ProductImageView {
  id: string;
  url: string;
  order: number;
}

export interface PublicProductDetail extends Omit<ProductCard, "store"> {
  description: string;
  images: ProductImageView[];
  store: (StoreRef & { logoUrl: string | null; description: string | null }) | null;
  /** Breadcrumb from root category down to the product's category. */
  categoryPath: CategoryRef[];
}

export interface PublicStore {
  storeName: string;
  storeSlug: string;
  description: string | null;
  logoUrl: string | null;
  memberSince: string;
  productCount: number;
  /** Average over the store's reviewed products; null when nothing is reviewed yet. */
  ratingAvg: string | null;
  ratingCount: number;
}

export type CartItemIssue =
  | "UNAVAILABLE"
  | "OUT_OF_STOCK"
  | "INSUFFICIENT_STOCK"
  | "SUPPLIER_SUSPENDED";

export interface CartItemView {
  id: string;
  productId: string;
  quantity: number;
  lineTotal: string;
  issue: CartItemIssue | null;
  product: ProductCard & { active: boolean };
}

export interface CartView {
  items: CartItemView[];
  itemCount: number;
  subtotal: string;
  /** True when at least one line would block checkout. */
  hasIssues: boolean;
}

export interface OrderItemView {
  id: string;
  productId: string;
  productSlug: string | null;
  supplierId: string;
  storeName: string | null;
  productName: string;
  productPrice: string;
  quantity: number;
  lineTotal: string;
  imageUrl: string | null;
  shippedAt: string | null;
  trackingNumber: string | null;
  subOrderId: string;
}

/** One store's part of an order. */
export interface SubOrderView {
  id: string;
  number: string;
  supplierId: string;
  storeName: string | null;
  storeSlug: string | null;
  status: OrderStatus;
  subtotal: string;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  refundedAt: string | null;
  /** Platform commission and the seller's payout: sellers and admins only. */
  commission: { rate: string; amount: string; payout: string } | null;
}

export interface OrderStatusHistoryView {
  id: string;
  status: OrderStatus;
  /** Set when the change was to one store's part. */
  subOrderId: string | null;
  storeName: string | null;
  notes: string | null;
  createdAt: string;
  changedBy: { id: string; name: string; role: Role } | null;
}

export interface OrderView {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: string;
  shippingAddress: Address;
  paidAt: string | null;
  paymentRef: string | null;
  createdAt: string;
  updatedAt: string;
  /** When a PENDING order will be auto-cancelled; null otherwise. */
  expiresAt: string | null;
  items: OrderItemView[];
  /** One per store; a seller sees only their own. */
  subOrders: SubOrderView[];
  statusHistory: OrderStatusHistoryView[];
  buyer: { id: string; name: string; email: string } | null;
  /** Always SAR: the currency the order was charged in. */
  currency: string;
  /** VAT included in totalAmount. */
  vatAmount: string;
  /** Online payment attempts, newest first. Empty for sellers. */
  payments: PaymentView[];
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: string;
  itemCount: number;
  createdAt: string;
  /** How many stores the order is split across. */
  storeCount: number;
  buyer?: { id: string; name: string; email: string };
}

/**
 * Supplier's view of an order: their own sub-order. `status` and
 * `orderNumber` are the sub-order's; `id` is the parent order's.
 */
export interface SupplierOrderSummary extends OrderSummary {
  subOrderId: string;
  supplierSubtotal: string;
  commissionAmount: string;
  payoutAmount: string;
  allShipped: boolean;
}

/** What a seller has earned, after the platform commission. */
export interface SupplierEarnings {
  commissionRate: string;
  /** Delivered: owed to the seller. */
  earned: { gross: string; commission: string; payout: string };
  /** Paid but not delivered yet. */
  pending: { gross: string; commission: string; payout: string };
}

export interface BuyerProfileView {
  name: string;
  email: string;
  phone: string | null;
  defaultAddress: Address | null;
}

export interface AdminDashboard {
  users: { total: number; buyers: number; suppliers: number; admins: number; suspended: number };
  products: { total: number; active: number; flagged: number };
  orders: { total: number; byStatus: Record<OrderStatus, number> };
  revenue: { allTime: string; last30Days: string };
  /** Platform commission on paid store orders (cancelled/refunded excluded). */
  commission: { allTime: string; last30Days: string; rate: string };
  revenueByDay: Array<{ date: string; revenue: string; orders: number }>;
  topSuppliers: Array<{ supplierId: string; storeName: string; revenue: string; unitsSold: number }>;
}

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  suspended: boolean;
  createdAt: string;
  storeName: string | null;
  productCount: number;
  orderCount: number;
  /** Identity verified through Nafath. */
  identityVerified: boolean;
}

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  price: string;
  stock: number;
  active: boolean;
  flagged: boolean;
  flagReason: string | null;
  coverImage: string | null;
  createdAt: string;
  category: CategoryRef;
  supplier: { id: string; name: string; storeName: string | null; suspended: boolean };
}

export interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string; role: Role } | null;
}

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  productCount: number;
  childCount: number;
}

// ── Reviews, wishlist, tracking, contact ───────────────────────────────────

export interface ReviewView {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  /** First name and last initial only. */
  author: string;
  verifiedPurchase: true;
  createdAt: string;
  updatedAt: string;
}

export interface RatingSummary {
  average: string;
  count: number;
  /** Count per star, index 0 = 1 star … index 4 = 5 stars. */
  distribution: [number, number, number, number, number];
}

export interface ProductReviewsResponse extends Paginated<ReviewView> {
  summary: RatingSummary;
}

/** Whether the signed-in buyer may review a product, and their review if any. */
export interface ReviewEligibility {
  canReview: boolean;
  review: (ReviewView & { hidden: boolean }) | null;
}

/** A delivered purchase on the buyer's "My reviews" page. */
export interface ReviewablePurchase {
  product: { id: string; name: string; slug: string | null; coverImage: string | null; available: boolean };
  deliveredAt: string;
  review: (ReviewView & { hidden: boolean }) | null;
}

export interface FeaturedReview extends ReviewView {
  product: { name: string; slug: string };
}

export interface AdminReviewView extends ReviewView {
  hidden: boolean;
  product: { id: string; name: string; slug: string };
  buyer: { id: string; name: string; email: string };
}

export interface WishlistEntry {
  addedAt: string;
  product: ProductCard & { available: boolean };
}

export interface TrackedOrderItem {
  productName: string;
  productSlug: string | null;
  imageUrl: string | null;
  quantity: number;
  storeName: string | null;
  shippedAt: string | null;
  trackingNumber: string | null;
  /** The store's part's status. */
  status: OrderStatus;
}

/** Public tracking view: no address, payment or buyer details. */
export interface TrackedOrder {
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
  itemCount: number;
  items: TrackedOrderItem[];
  timeline: Array<{ status: OrderStatus; createdAt: string }>;
}

export interface ContactMessageView {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  resolved: boolean;
  createdAt: string;
  fromAccount: boolean;
}
