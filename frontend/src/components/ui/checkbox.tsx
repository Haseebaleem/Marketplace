"use client";

import { Checkbox as Base } from "@base-ui/react/checkbox";
import { Check } from "lucide-react";
import { cn } from "@/utils/cn";

export function Checkbox({ checked, onCheckedChange, className, ...rest }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; className?: string; "aria-label"?: string;
}) {
  return (
    <Base.Root
      checked={checked}
      onCheckedChange={(v) => onCheckedChange(Boolean(v))}
      aria-label={rest["aria-label"]}
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded border border-input bg-card",
        "data-[checked]:border-primary data-[checked]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Base.Indicator><Check className="size-3 text-primary-foreground" strokeWidth={3} /></Base.Indicator>
    </Base.Root>
  );
}
