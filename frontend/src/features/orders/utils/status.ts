import type { OrderStatus } from "@marketplace/shared";
import { orderStatusSchema } from "@marketplace/shared";
import type { BadgeProps } from "@/components/ui/badge";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Awaiting payment",
  PAID: "Paid",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

export const ORDER_STATUS_TONE: Record<OrderStatus, NonNullable<BadgeProps["tone"]>> = {
  PENDING: "warning",
  PAID: "info",
  PROCESSING: "primary",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "neutral",
  REFUNDED: "danger",
};

export const orderStatusLabel = (s: OrderStatus) => ORDER_STATUS_LABEL[s];

/** Options for a status filter select, "" meaning all. */
export const ORDER_STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  ...orderStatusSchema.options.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] })),
];
