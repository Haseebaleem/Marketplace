import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "flex min-h-20 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm shadow-xs",
        "placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:border-primary",
        "focus-visible:ring-3 focus-visible:ring-primary/15 aria-[invalid=true]:border-danger",
        className,
      )}
      {...props}
    />
  );
}
