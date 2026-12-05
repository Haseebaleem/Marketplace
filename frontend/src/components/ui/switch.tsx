"use client";

import { Switch as Base } from "@base-ui/react/switch";
import { cn } from "@/utils/cn";

export function Switch({ checked, onCheckedChange, disabled, className, ...rest }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean; className?: string; "aria-label"?: string;
}) {
  return (
    <Base.Root
      checked={checked}
      onCheckedChange={(v) => onCheckedChange(Boolean(v))}
      disabled={disabled}
      aria-label={rest["aria-label"]}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-input transition-colors",
        "data-[checked]:bg-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[disabled]:opacity-50",
        className,
      )}
    >
      <Base.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[checked]:translate-x-4 rtl:-translate-x-0.5 rtl:data-[checked]:-translate-x-4" />
    </Base.Root>
  );
}
