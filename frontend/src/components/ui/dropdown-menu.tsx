"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { cn } from "@/utils/cn";

export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({ children, align = "end", className }: {
  children: ReactNode; align?: "start" | "center" | "end"; className?: string;
}) {
  return (
    <Menu.Portal>
      <Menu.Positioner sideOffset={6} align={align} className="z-50">
        <Menu.Popup
          className={cn(
            "min-w-48 rounded-xl border bg-popover p-1 text-popover-foreground shadow-xl outline-none",
            "origin-[var(--transform-origin)] transition-[transform,opacity] data-[starting-style]:scale-95 data-[starting-style]:opacity-0",
            className,
          )}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

const itemClass = (danger?: boolean, className?: string) =>
  cn(
    "flex cursor-default items-center gap-2 rounded-lg px-2.5 py-2 text-sm outline-none select-none [&_svg]:size-4",
    "data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:opacity-50",
    danger && "text-danger data-[highlighted]:bg-danger/10 data-[highlighted]:text-danger",
    className,
  );

/** A menu row: pass `href` for navigation, `onClick` for an action. */
export function DropdownMenuItem({ children, onClick, href, danger, className }: {
  children: ReactNode; onClick?: () => void; href?: string; danger?: boolean; className?: string;
}) {
  return (
    <Menu.Item
      onClick={onClick}
      render={href ? <Link href={href} /> : undefined}
      className={itemClass(danger, className)}
    >
      {children}
    </Menu.Item>
  );
}

export function DropdownMenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">{children}</div>;
}

export function DropdownMenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-border" />;
}
