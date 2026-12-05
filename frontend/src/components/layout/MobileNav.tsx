"use client";

import { Dialog as Base } from "@base-ui/react/dialog";
import { ExternalLink } from "lucide-react";
import { NAVIGATION, type NavArea } from "@/constants/navigation";
import { Logo } from "@/components/common/Logo";
import { ButtonLink } from "@/components/ui/button";
import { useUiStore } from "@/store/ui.store";
import { useT } from "@/i18n/I18nProvider";
import { SidebarNav } from "./sidebar/SidebarNav";
import { CurrencySwitcher, LanguageSwitcher } from "./LocaleSwitchers";

/** Slide-in drawer navigation for small screens. */
export function MobileNav({ nav }: { nav: NavArea }) {
  const open = useUiStore((s) => s.mobileNavOpen);
  const setOpen = useUiStore((s) => s.setMobileNav);
  const close = () => setOpen(false);
  const t = useT();
  return (
    <Base.Root open={open} onOpenChange={setOpen}>
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 lg:hidden" />
        <Base.Popup className="fixed inset-y-0 start-0 z-50 w-72 overflow-y-auto border-e bg-sidebar shadow-2xl transition-transform data-[starting-style]:-translate-x-full data-[ending-style]:-translate-x-full rtl:data-[starting-style]:translate-x-full rtl:data-[ending-style]:translate-x-full lg:hidden">
          <Base.Title className="sr-only">{t("Navigation")}</Base.Title>
          <div className="flex h-14 items-center border-b px-4"><Logo /></div>
          <SidebarNav sections={NAVIGATION[nav]} onNavigate={close} />
          <div className="flex gap-2 px-6 pb-3"><LanguageSwitcher /><CurrencySwitcher /></div>
          <div className="px-3">
            <ButtonLink href="/" variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={close}>
              <ExternalLink /> {t("View shop")}
            </ButtonLink>
          </div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
