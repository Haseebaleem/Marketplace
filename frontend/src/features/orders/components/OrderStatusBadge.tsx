"use client";

import type { OrderStatus } from "@marketplace/shared";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/I18nProvider";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "../utils/status";

/** Colour + text: status is never conveyed by colour alone. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  return <Badge tone={ORDER_STATUS_TONE[status]}>{t(ORDER_STATUS_LABEL[status])}</Badge>;
}
