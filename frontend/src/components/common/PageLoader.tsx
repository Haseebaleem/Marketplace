"use client";

import { useT } from "@/i18n/I18nProvider";

export function PageLoader({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3" role="status" aria-live="polite">
      <div className="relative size-10">
        <div className="absolute inset-0 rounded-full bg-brand-gradient opacity-25 blur-md" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
      </div>
      <span className="text-xs text-muted-foreground">{label ?? t("Loading")}…</span>
    </div>
  );
}
