import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Calendar, Package, Store } from "lucide-react";
import { BackendDown } from "@/components/common/BackendDown";
import { EmptyState } from "@/components/common/EmptyState";
import { LinkPagination } from "@/components/common/Pagination";
import { assetUrl } from "@/config/env";
import { BrowseFilters, CatalogToolbar } from "@/features/catalog/components/BrowseFilters";
import { ProductGrid } from "@/features/catalog/components/ProductCard";
import { catalogApi } from "@/features/catalog/services/catalogApi";
import { StarRating } from "@/features/reviews/components/StarRating";
import { one } from "@/features/catalog/utils/categories";
import { isNotFound } from "@/services/api-client";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await getI18n();
  try {
    const { store } = await catalogApi.store((await params).slug, { limit: 1 });
    return { title: store.storeName, description: store.description ?? t("Shop {name} on Marketplace", { name: store.storeName }) };
  } catch {
    return { title: t("Store") };
  }
}

export default async function StorePage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const { t, tp, date } = await getI18n();
  const query = {
    category: one(sp.category),
    minPrice: one(sp.minPrice),
    maxPrice: one(sp.maxPrice),
    minRating: one(sp.minRating),
    inStock: one(sp.inStock),
    search: one(sp.search),
    sort: one(sp.sort),
  };
  let data;
  let categories;
  try {
    [data, categories] = await Promise.all([
      catalogApi.store(slug, { ...query, page: one(sp.page) ?? "1", limit: 12 }),
      catalogApi.navCategories().then((r) => r.categories),
    ]);
  } catch (err) {
    if (isNotFound(err)) notFound();
    return <BackendDown />;
  }
  const { store, products } = data;
  const logo = assetUrl(store.logoUrl);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <header className="relative overflow-hidden rounded-3xl border bg-card shadow-elev">
        <div className="h-28 bg-brand-gradient opacity-90 sm:h-36" aria-hidden />
        <div className="relative flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end">
          <div className="relative -mt-12 grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-card bg-muted shadow-lg">
            {logo ? <Image src={logo} alt={t("{name} logo", { name: store.storeName })} fill sizes="96px" className="object-cover" priority /> : <Store className="size-8 text-muted-foreground" />}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{store.storeName}</h1>
            {store.description && <p className="max-w-2xl text-muted-foreground">{store.description}</p>}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {store.ratingAvg && (
                <span className="flex items-center gap-1.5">
                  <StarRating value={Number(store.ratingAvg)} />
                  <span className="num font-medium text-foreground">{Number(store.ratingAvg).toFixed(1)}</span>
                  <span className="num">({tp(store.ratingCount, "{count} review", "{count} reviews")})</span>
                </span>
              )}
              <span className="flex items-center gap-1.5"><Package className="size-4" />{t("{count} products", { count: store.productCount })}</span>
              <span className="flex items-center gap-1.5"><Calendar className="size-4" /> {t("Selling since {date}", { date: date(store.memberSince) })}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-36">
            <Suspense>
              <BrowseFilters categories={categories} />
            </Suspense>
          </div>
        </aside>
        <section className="min-w-0 space-y-6">
          <Suspense>
            <CatalogToolbar categories={categories} total={products.pagination.total} />
          </Suspense>
          {products.data.length === 0 ? <EmptyState title={t("No products match")} description={t("Try clearing some filters.")} /> : <ProductGrid products={products.data} eagerCount={4} />}
          <LinkPagination pagination={products.pagination} basePath={`/stores/${store.storeSlug}`} params={query} />
        </section>
      </div>
    </div>
  );
}
