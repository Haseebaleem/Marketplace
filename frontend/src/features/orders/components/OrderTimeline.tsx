"use client";

import type { OrderStatus, OrderStatusHistoryView } from "@marketplace/shared";
import { useI18n } from "@/i18n/I18nProvider";
import { orderStatusLabel } from "../utils/status";

const ROLE: Record<string, string> = { ADMIN: "admin", SUPPLIER: "seller", BUYER: "buyer" };

type T = ReturnType<typeof useI18n>["t"];

/**
 * The API writes a few fixed notes into the history (in English); show those
 * in the page's language. Notes people typed are shown as written.
 */
export function localizeNote(note: string, t: T): string {
  switch (note) {
    case "Order placed": return t("Order placed");
    case "Delivery confirmed by buyer": return t("Delivery confirmed by buyer");
    case "Seller started fulfilment": return t("Seller started fulfilment");
    case "All items shipped": return t("All items shipped");
    case "Cancelled by buyer": return t("Cancelled by buyer");
    case "Refunded by admin; stock restored": return t("Refunded by admin; stock restored");
    case "Paid online": return t("Paid online");
    case "Items shipped": return t("Items shipped");
    case "Seller is preparing the items": return t("Seller is preparing the items");
  }
  let m = /^Paid with card ending (\d{4})$/.exec(note);
  if (m) return t("Paid with card ending {last4}", { last4: m[1]! });
  m = /^Paid online \((.+)\)$/.exec(note);
  if (m) return t("Paid online ({method})", { method: m[1]!.toUpperCase() });
  m = /^Cancelled by the seller: (.+)$/.exec(note);
  if (m) return t("Cancelled by the seller: {reason}", { reason: m[1]! });
  m = /^Set to ([A-Z]+) by admin$/.exec(note);
  if (m) return t("Set to {status} by admin", { status: t(orderStatusLabel(m[1] as OrderStatus)) });
  m = /^Tracking: (.+)$/.exec(note);
  if (m) return t("Tracking: {number}", { number: m[1]! });
  m = /^Expired: not paid within (\d+)h\. Stock released\.$/.exec(note);
  if (m) return t("Expired: not paid within {hours}h. Stock released.", { hours: m[1]! });
  return note;
}

export function OrderTimeline({ history }: { history: OrderStatusHistoryView[] }) {
  const { t, dateTime } = useI18n();
  return (
    <ol className="relative space-y-5 border-s ps-6">
      {history.map((h, i) => (
        <li key={h.id} className="relative">
          <span
            className={`absolute -start-[29px] top-1 size-2.5 rounded-full ring-4 ring-card ${i === history.length - 1 ? "bg-brand-gradient" : "bg-primary/50"}`}
            aria-hidden
          />
          <p className="text-sm font-medium">
            {t(orderStatusLabel(h.status))}
            {h.storeName && <span className="font-normal text-muted-foreground"> · {h.storeName}</span>}
          </p>
          <p className="text-xs text-muted-foreground">
            {dateTime(h.createdAt)} · {h.changedBy ? `${h.changedBy.name} (${t(ROLE[h.changedBy.role] ?? h.changedBy.role)})` : t("System")}
          </p>
          {h.notes && <p className="mt-1 text-sm text-muted-foreground">{localizeNote(h.notes, t)}</p>}
        </li>
      ))}
    </ol>
  );
}
