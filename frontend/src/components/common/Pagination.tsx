"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pagination as PageInfo } from "@marketplace/shared";
import { Button, ButtonLink } from "@/components/ui/button";
import { useT } from "@/i18n/I18nProvider";

function Summary({ page, totalPages, total }: PageInfo) {
  const t = useT();
  return <span className="num text-xs text-muted-foreground">{t("Page {page} of {pages} · {total} total", { page, pages: totalPages, total })}</span>;
}

/** Client-state pagination for TanStack Query lists. */
export function Pagination({ pagination, onPage }: { pagination: PageInfo | undefined; onPage: (page: number) => void }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages } = pagination;
  return <PaginationButtons pagination={pagination} onPage={onPage} page={page} totalPages={totalPages} />;
}

function PaginationButtons({ pagination, onPage, page, totalPages }: { pagination: PageInfo; onPage: (page: number) => void; page: number; totalPages: number }) {
  const t = useT();
  return (
    <nav className="flex items-center justify-between gap-3 pt-2" aria-label={t("Pagination")}>
      <Summary {...pagination} />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="rtl:-scale-x-100" /> {t("Previous")}
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          {t("Next")} <ChevronRight className="rtl:-scale-x-100" />
        </Button>
      </div>
    </nav>
  );
}

/** Server-rendered pagination: plain links to ?page=N keeping the other params. */
export function LinkPagination({ pagination, basePath, params }: {
  pagination: PageInfo; basePath: string; params: Record<string, string | undefined>;
}) {
  if (pagination.totalPages <= 1) return null;
  const href = (page: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    qs.set("page", String(page));
    return `${basePath}?${qs.toString()}`;
  };
  const disabled = "pointer-events-none opacity-50";
  return <LinkButtons pagination={pagination} href={href} disabled={disabled} />;
}

function LinkButtons({ pagination, href, disabled }: { pagination: PageInfo; href: (page: number) => string; disabled: string }) {
  const t = useT();
  const { page, totalPages } = pagination;
  return (
    <nav className="flex items-center justify-between gap-3 pt-2" aria-label={t("Pagination")}>
      <Summary {...pagination} />
      <div className="flex gap-2">
        <ButtonLink variant="outline" size="sm" href={href(Math.max(1, page - 1))} aria-disabled={page <= 1} className={page <= 1 ? disabled : undefined}>
          <ChevronLeft className="rtl:-scale-x-100" /> {t("Previous")}
        </ButtonLink>
        <ButtonLink variant="outline" size="sm" href={href(Math.min(totalPages, page + 1))} aria-disabled={page >= totalPages} className={page >= totalPages ? disabled : undefined}>
          {t("Next")} <ChevronRight className="rtl:-scale-x-100" />
        </ButtonLink>
      </div>
    </nav>
  );
}

