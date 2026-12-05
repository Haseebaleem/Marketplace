"use client";

import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AdminDashboard, OrderStatus } from "@marketplace/shared";
import { ORDER_STATUS_LABEL } from "@/features/orders/utils/status";
import { useI18n } from "@/i18n/I18nProvider";

const tick = { className: "chart-tick" };

type Row = Record<string, string | number>;

function ChartTooltip({ active, payload, label, format }: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: Row }>;
  label?: string | number;
  format: (row: Row) => string;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-elev">
      <p className="font-medium">{label}</p>
      <p className="num text-muted-foreground">{format(row)}</p>
    </div>
  );
}

/** Daily revenue (SAR), last 30 days. One series, so no legend: the card title names it. */
export function RevenueChart({ data }: { data: AdminDashboard["revenueByDay"] }) {
  const { t, tp, sar, locale, dir } = useI18n();
  const rtl = dir === "rtl";
  const day = new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", { month: "short", day: "numeric", timeZone: "UTC" });
  const compact = new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en", { notation: "compact", maximumFractionDigits: 1 });
  const rows = data.map((d) => ({ label: day.format(new Date(`${d.date.slice(0, 10)}T00:00:00Z`)), revenue: Number(d.revenue), orders: d.orders }));
  return (
    <div className="chart h-64 text-primary" role="img" aria-label={t("Daily revenue for the last 30 days")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" reversed={rtl} tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis orientation={rtl ? "right" : "left"} tick={tick} tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => compact.format(v)} />
          <Tooltip
            cursor={{ className: "chart-cursor" }}
            content={(p) => (
              <ChartTooltip {...p} format={(r) => `${sar(String(r.revenue))} · ${tp(Number(r.orders), "{count} order", "{count} orders")}`} />
            )}
          />
          <Bar dataKey="revenue" fill="currentColor" radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Order count per status, all time, in lifecycle order. */
export function OrdersByStatusChart({ data }: { data: Record<OrderStatus, number> }) {
  const { t, tp, dir } = useI18n();
  const rtl = dir === "rtl";
  const rows = (Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map((s) => ({ label: t(ORDER_STATUS_LABEL[s]), count: data[s] ?? 0 }));
  return (
    <div className="chart h-64 text-primary" role="img" aria-label={t("Orders by status")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: rtl ? 0 : 32, left: rtl ? 32 : 0, bottom: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide allowDecimals={false} reversed={rtl} />
          <YAxis type="category" dataKey="label" orientation={rtl ? "right" : "left"} tick={tick} tickLine={false} axisLine={false} width={120} />
          <Tooltip cursor={{ className: "chart-cursor" }} content={(p) => <ChartTooltip {...p} format={(r) => tp(Number(r.count), "{count} order", "{count} orders")} />} />
          <Bar dataKey="count" fill="currentColor" radius={rtl ? [4, 0, 0, 4] : [0, 4, 4, 0]} maxBarSize={18}>
            <LabelList dataKey="count" position={rtl ? "left" : "right"} className="chart-label" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
