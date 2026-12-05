"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useT } from "@/i18n/I18nProvider";

export function SectionHeader({ eyebrow, title, description, href, linkLabel }: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  href?: string;
  linkLabel?: string;
}) {
  const t = useT();
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="space-y-1">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>}
        <h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h2>
        {description && <p className="max-w-xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {href && (
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
          {linkLabel ?? t("View all")} <ArrowRight className="rtl:-scale-x-100 size-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
