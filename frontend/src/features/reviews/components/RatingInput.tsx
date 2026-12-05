"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** 1-5 star picker, keyboard friendly (it is a radio group). */
export function RatingInput({ value, onChange, id }: { value: number; onChange: (v: number) => void; id?: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const t = useT();
  return (
    <div className="flex items-center gap-3">
      <div id={id} role="radiogroup" aria-label={t("Rating")} className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={t("{count} stars", { count: n })}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Star className={cn("size-7 transition-colors", n <= shown ? "fill-warning text-warning" : "fill-muted text-border")} />
          </button>
        ))}
      </div>
      <span className="text-sm font-medium text-muted-foreground">{LABELS[shown] ? t(LABELS[shown]) : ""}</span>
    </div>
  );
}
