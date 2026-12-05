import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-[13px] font-medium leading-none text-foreground/90", className)} {...props} />;
}
