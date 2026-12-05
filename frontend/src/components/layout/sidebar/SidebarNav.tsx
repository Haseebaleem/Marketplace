"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeHref, type NavItem, type NavSection } from "@/constants/navigation";
import { Tooltip } from "@/components/ui/tooltip";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

function SidebarItem({ item, active, collapsed, onNavigate }: {
  item: NavItem; active: boolean; collapsed: boolean; onNavigate?: () => void;
}) {
  const t = useT();
  const label = t(item.label);
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors",
        "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground",
        active && "bg-sidebar-accent text-sidebar-foreground",
        collapsed && "justify-center px-0",
      )}
    >
      {active && <span className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-brand-gradient" />}
      <item.icon className={cn("size-4 shrink-0", active && "text-primary")} aria-hidden />
      {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
    </Link>
  );
  return collapsed ? <Tooltip content={label} side="right">{link}</Tooltip> : link;
}

export function SidebarNav({ sections, collapsed = false, onNavigate }: {
  sections: NavSection[]; collapsed?: boolean; onNavigate?: () => void;
}) {
  const current = activeHref(sections, usePathname());
  const t = useT();
  return (
    <nav className="flex flex-col gap-5 px-3 py-4" aria-label={t("Main")}>
      {sections.map((s) => (
        <div key={s.title} className="space-y-1">
          {!collapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t(s.title)}</div>
          )}
          {s.items.map((i) => <SidebarItem key={i.href} item={i} active={i.href === current} collapsed={collapsed} onNavigate={onNavigate} />)}
        </div>
      ))}
    </nav>
  );
}
