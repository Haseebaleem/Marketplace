"use client";

import { Star } from "lucide-react";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

/** Read-only stars with partial fill, e.g. 4.3. */
export function StarRating({ value, size = "sm", className }: { value: number; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const px = { xs: "size-3", sm: "size-3.5", md: "size-4", lg: "size-5" }[size];
  const pct = Math.max(0, Math.min(5, value)) * 20;
  const t = useT();
  return (
    <span className={cn("relative inline-flex shrink-0", className)} role="img" aria-label={t("{value} out of 5 stars", { value: value.toFixed(1) })}>
      <span className="flex gap-0.5 text-border" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => <Star key={i} className={cn(px, "fill-current")} />)}
      </span>
      <span className="absolute inset-y-0 start-0 flex gap-0.5 overflow-hidden text-warning" style={{ width: `${pct}%` }} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => <Star key={i} className={cn(px, "shrink-0 fill-current")} />)}
      </span>
    </span>
  );
}

/** "★★★★☆ 4.3 (12)" or nothing when unrated. */
export function RatingInline({ avg, count, className }: { avg: string | number; count: number; className?: string }) {
  if (count === 0) return null;
  const value = Number(avg);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <StarRating value={value} size="xs" />
      <span className="num font-medium text-foreground">{value.toFixed(1)}</span>
      <span className="num">({count})</span>
    </span>
  );
}
