"use client";

import { Check, CircleX } from "lucide-react";
import type { OrderStatus } from "@marketplace/shared";
import { cn } from "@/utils/cn";
import { useI18n } from "@/i18n/I18nProvider";

const STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: "PENDING", label: "Placed" },
  { status: "PAID", label: "Paid" },
  { status: "PROCESSING", label: "Preparing" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "DELIVERED", label: "Delivered" },
];
const STEP_INDEX: Partial<Record<OrderStatus, number>> = { PENDING: 0, PAID: 1, PROCESSING: 2, SHIPPED: 3, DELIVERED: 4 };

/** Placed → Paid → Preparing → Shipped → Delivered, with the time each step happened. */
export function OrderProgress({ order }: { order: { status: OrderStatus; timeline: Array<{ status: OrderStatus; createdAt: string }> } }) {
  const { t, dateTime } = useI18n();
  if (order.status === "CANCELLED" || order.status === "REFUNDED") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm">
        <CircleX className="size-5 shrink-0 text-danger" />
        {order.status === "CANCELLED"
          ? t("This order was cancelled. Any payment is returned to the original method.")
          : t("This order was refunded. Any payment is returned to the original method.")}
      </div>
    );
  }
  const current = STEP_INDEX[order.status] ?? 0;
  const reachedAt = (s: OrderStatus) => order.timeline.find((x) => x.status === s)?.createdAt;
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label={t("Order progress")}>
      {STEPS.map((step, i) => {
        const done = i <= current;
        const at = reachedAt(step.status);
        return (
          <li key={step.status} className="relative flex flex-col items-center gap-2 text-center" aria-current={i === current ? "step" : undefined}>
            {i > 0 && <span className={cn("absolute end-1/2 top-4 h-0.5 w-full -translate-y-1/2", i <= current ? "bg-primary" : "bg-border")} aria-hidden />}
            <span className={cn("relative z-10 grid size-8 place-items-center rounded-full border-2 bg-card", done ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground")}>
              {done ? <Check className="size-4" /> : <span className="num text-xs">{i + 1}</span>}
            </span>
            <span className={cn("text-xs font-medium", !done && "text-muted-foreground")}>{t(step.label)}</span>
            {at && <span className="hidden text-[11px] text-muted-foreground sm:block">{dateTime(at)}</span>}
          </li>
        );
      })}
    </ol>
  );
}
