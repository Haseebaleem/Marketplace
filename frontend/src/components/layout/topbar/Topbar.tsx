"use client";

import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/store/ui.store";
import { TourButton } from "@/features/tour/TourButton";
import { useT } from "@/i18n/I18nProvider";
import { UserMenu } from "./UserMenu";

export function Topbar({ title }: { title: string }) {
  const setMobileNav = useUiStore((s) => s.setMobileNav);
  const t = useT();
  return (
    <header className="glass sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileNav(true)} aria-label={t("Open navigation")}>
        <Menu />
      </Button>
      <span className="text-sm font-medium text-muted-foreground">{t(title)}</span>
      <div className="ms-auto flex items-center gap-1">
        <TourButton />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
