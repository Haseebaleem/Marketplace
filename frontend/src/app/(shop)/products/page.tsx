import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, PackageSearch } from "lucide-react";
import { BackendDown } from "@/components/common/BackendDown";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { LinkPagination } from "@/components/common/Pagination";
import { ButtonLink } from "@/components/ui/button";
import { BrowseFilters, CatalogToolbar } from "@/features/catalog/components/BrowseFilters";
import { CategoryIcon } from "@/features/catalog/components/CategoryIcon";
import { ProductGrid } from "@/features/catalog/components/ProductCard";
import { catalogApi } from "@/features/catalog/services/catalogApi";
import { findCategoryPath, one } from "@/features/catalog/utils/categories";
import { ApiError } from "@/services/api-client";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const PARAM_KEYS = ["search", "category", "minPrice", "maxPrice", "minRating", "inStock", "sort"] as const;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  const { t } = await getI18n();
  const search = one(sp.search);
  if (search) return { title: `“${search}”`, robots: { index: false } };
  const category = one(sp.category);
  if (category) {
    try {
      const path = findCategoryPath((await catalogApi.navCategories()).categories, category);
      if (path) return { title: t(path.at(-1)!.name), description: t("Shop {name} from independent sellers.", { name: t(path.at(-1)!.name) }) };
    } catch {
      // Fall through.
    }
  }
  return { title: t("Shop all products") };
}

export default async function BrowsePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { t } = await getI18n();
  const params = Object.fromEntries(PARAM_KEYS.map((k) => [k, one(sp[k])])) as Record<(typeof PARAM_KEYS)[number], string | undefined>;
  const page = one(sp.page) ?? "1";

  let result;
  let categories;
  let invalid: unknown = null;
  try {
    // Both requests at once instead of one after the other.
    const [nav, products] = await Promise.all([
      catalogApi.navCategories(),
      catalogApi.products({ ...params, page, limit: 24 }).then(
        (data) => ({ data, error: null }),
        (err: unknown) => {
          // Bad filter values (e.g. min > max): show the message, not a crash.
          if (err instanceof ApiError && err.status === 400) return { data: undefined, error: err };
          throw err;
        },
      ),
    ]);
    categories = nav.categories;
    result = products.data;
    invalid = products.error;
  } catch {
    return <BackendDown />;
  }

  const path = findCategoryPath(categories, params.category);
  const current = path?.at(-1);
  // Subcategories to drill into: the current category's children, or its siblings.
  const drill = current ? (current.children.length > 0 ? current.children : (path!.at(-2)?.children ?? [])) : categories;
  const heading = params.search ? t("Results for “{query}”", { query: params.search }) : (current ? t(current.name) : t("All products"));

  return (
    <div>
      <section className="relative overflow-hidden border-b bg-sidebar">
        <div className="absolute inset-0 bg-grid opacity-60" aria-hidden />
        <div className="relative mx-auto max-w-7xl space-y-4 px-4 py-8 sm:px-6">
          <nav className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground" aria-label={t("Breadcrumb")}>
            <Link href="/" className="hover:text-foreground">{t("Home")}</Link>
            <ChevronRight className="rtl:-scale-x-100 size-3" />
            <Link href="/products" className="hover:text-foreground">{t("Shop")}</Link>
            {path?.map((c) => (
              <span key={c.id} className="flex items-center gap-1">
                <ChevronRight className="rtl:-scale-x-100 size-3" />
                <Link href={`/products?category=${c.slug}`} className="hover:text-foreground">{t(c.name)}</Link>
              </span>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {current && <span className="grid size-11 place-items-center rounded-xl bg-card text-primary shadow-elev"><CategoryIcon slug={path?.[0]?.slug ?? ""} className="size-5" /></span>}
            <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
          </div>
          {drill.length > 0 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {drill.map((c) => (
                <Link
                  key={c.id}
                  href={`/products?category=${c.slug}`}
                  aria-current={c.slug === params.category ? "page" : undefined}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                    c.slug === params.category ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40 hover:text-primary"
                  }`}
                >
                  {t(c.name)}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-36">
            <Suspense>
              <BrowseFilters categories={categories} />
            </Suspense>
          </div>
        </aside>
        <section className="min-w-0 space-y-6">
          <Suspense>
            <CatalogToolbar categories={categories} total={result?.pagination.total ?? 0} />
          </Suspense>
          <ErrorAlert error={invalid} />
          {result && result.data.length === 0 && (
            <EmptyState
              icon={PackageSearch}
              title={t("No products match these filters")}
              description={t("Try a different search term, widen the price range or clear some filters.")}
              action={<ButtonLink href="/products" size="sm" variant="outline">{t("Clear all filters")}</ButtonLink>}
            />
          )}
          {result && result.data.length > 0 && <ProductGrid products={result.data} eagerCount={4} columns={4} />}
          {result && <LinkPagination pagination={result.pagination} basePath="/products" params={params} />}
        </section>
      </div>
    </div>
  );
}
