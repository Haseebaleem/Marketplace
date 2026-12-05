"use client";

import type { ReactNode } from "react";
import { Tabs as Base } from "@base-ui/react/tabs";
import { cn } from "@/utils/cn";

export const Tabs = Base.Root;
export const TabsPanel = Base.Panel;

export function TabsList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    // one row that scrolls sideways on phones (wrapping breaks the sliding indicator)
    <Base.List className={cn("relative inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-muted p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
      {children}
      <Base.Indicator className="absolute left-[var(--active-tab-left)] top-1 -z-0 h-[calc(100%-0.5rem)] w-[var(--active-tab-width)] rounded-md bg-card shadow-sm transition-all duration-200" />
    </Base.List>
  );
}

export function TabsTab({ value, children }: { value: string; children: ReactNode }) {
  return (
    <Base.Tab
      value={value}
      className="relative z-10 shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors data-[active]:text-foreground hover:text-foreground"
    >
      {children}
    </Base.Tab>
  );
}
