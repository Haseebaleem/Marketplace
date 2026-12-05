import type { Metadata } from "next";
import { Search, Store } from "lucide-react";
import { BackendDown } from "@/components/common/BackendDown";
import { PageHero } from "@/components/common/ContentPage";
import { EmptyState } from "@/components/common/EmptyState";
import { LinkPagination } from "@/components/common/Pagination";
import { ButtonLink } from "@/components/ui/button";
import { StoreCard } from "@/features/catalog/components/StoreCard";
import { catalogApi } from "@/features/catalog/services/catalogApi";
import { one } from "@/features/catalog/utils/categories";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Stores"), description: t("Browse every independent store on Marketplace.") };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StoresPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { t, tp } = await getI18n();
  const search = one(sp.search)?.trim() || undefined;
  let result;
  try {
    result = await catalogApi.stores({ page: one(sp.page) ?? "1", limit: 24, search });
  } catch {
    return <BackendDown />;
  }

  return (
    <>
      <PageHero eyebrow={t("Stores")} title={t("Shop by store")} description={t("Every store is run by a Nafath-verified seller who ships their own orders.")}>
        <form action="/stores" method="get" role="search" className="flex max-w-md items-center gap-2 rounded-xl border bg-card p-1 shadow-elev">
          <Search className="ms-2.5 size-4 text-muted-foreground" aria-hidden />
          <input name="search" defaultValue={search} placeholder={t("Find a store")} aria-label={t("Find a store")} className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" />
          <button type="submit" className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">{t("Search")}</button>
        </form>
      </PageHero>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <p className="text-sm text-muted-foreground">
          {tp(result.pagination.total, "{count} store", "{count} stores")}
          {search && <> {t("matching “{query}”", { query: search })}</>}
        </p>
        {result.data.length === 0 ? (
          <EmptyState
            icon={Store}
            title={search ? t("No stores match") : t("No stores yet")}
            description={search ? t("Try another name.") : t("Be the first to open one.")}
            action={search ? <ButtonLink href="/stores" size="sm" variant="outline">{t("Show all stores")}</ButtonLink> : <ButtonLink href="/register?role=SUPPLIER" size="sm">{t("Open a store")}</ButtonLink>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {result.data.map((s) => <StoreCard key={s.storeSlug} store={s} />)}
          </div>
        )}
        <LinkPagination pagination={result.pagination} basePath="/stores" params={{ search }} />
      </div>
    </>
  );
}
