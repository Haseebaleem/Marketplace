"use client";

import Link from "next/link";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

/** Brand mark: a shopping bag in the teal -> aqua gradient. */
export function Logo({ className, withText = true, href = "/" }: { className?: string; withText?: boolean; href?: string }) {
  const t = useT();
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)} aria-label={t("Marketplace home")}>
      <span className="relative grid size-8 shrink-0 place-items-center rounded-lg bg-brand-gradient shadow-[0_0_18px_-4px_var(--brand)]">
        <svg viewBox="0 0 24 24" className="size-[18px] text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z" fill="currentColor" fillOpacity=".18" strokeLinejoin="round" />
          <path d="M9 10V7a3 3 0 0 1 6 0v3" strokeLinecap="round" />
        </svg>
      </span>
      {withText && (
        <span className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight">{t("Marketplace")}</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{t("Multi-vendor")}</span>
        </span>
      )}
    </Link>
  );
}
