"use client";

import { ExternalLink, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAVIGATION, type NavArea } from "@/constants/navigation";
import { Logo } from "@/components/common/Logo";
import { Button, ButtonLink } from "@/components/ui/button";
import { useUiStore } from "@/store/ui.store";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { CurrencySwitcher, LanguageSwitcher } from "../LocaleSwitchers";
import { SidebarNav } from "./SidebarNav";

/** Desktop sidebar (collapsible). Mobile uses MobileNav. */
export function Sidebar({ nav, area }: { nav: NavArea; area: string }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const t = useT();
  return (
    <aside
      data-tour="sidebar"
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-e bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-[68px]" : "w-64",
      )}
    >
      <div className={cn("flex h-14 items-center border-b px-4", collapsed ? "justify-center" : "justify-between")}>
        {!collapsed && <Logo />}
        <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")}>
          {collapsed ? <PanelLeftOpen className="rtl:-scale-x-100" /> : <PanelLeftClose className="rtl:-scale-x-100" />}
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto"><SidebarNav sections={NAVIGATION[nav]} collapsed={collapsed} /></div>
      {!collapsed && (
        <div className="space-y-2 p-3">
          <div className="rounded-xl border bg-card p-3 shadow-elev">
            <div className="flex items-center gap-2 text-xs font-medium">
              <span className="size-1.5 rounded-full bg-success live-dot" aria-hidden />
              {t(area)}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{t("Changes go live in the shop immediately.")}</p>
          </div>
          <div className="flex items-center gap-1"><LanguageSwitcher /><CurrencySwitcher /></div>
          <ButtonLink href="/" variant="ghost" size="sm" className="w-full justify-start text-muted-foreground">
            <ExternalLink /> {t("View shop")}
          </ButtonLink>
        </div>
      )}
    </aside>
  );
}
