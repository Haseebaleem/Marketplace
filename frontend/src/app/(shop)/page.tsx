import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, BadgeCheck, CreditCard, PackageCheck, Quote, Search, ShoppingBag, Sparkles, Store, TrendingUp,
} from "lucide-react";
import { thumbUrl } from "@marketplace/shared";
import { BackendDown } from "@/components/common/BackendDown";
import { EmptyState } from "@/components/common/EmptyState";
import { SectionHeader } from "@/components/common/SectionHeader";
import { ButtonLink } from "@/components/ui/button";
import { assetUrl } from "@/config/env";
import { categoryIcon } from "@/constants/site";
import { ProductGrid, ProductRail } from "@/features/catalog/components/ProductCard";
import { StoreCard } from "@/features/catalog/components/StoreCard";
import { catalogApi } from "@/features/catalog/services/catalogApi";
import { StarRating } from "@/features/reviews/components/StarRating";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";

const STEPS = [
  { icon: Search, title: "Find it", text: "Search thousands of products from independent sellers, or browse by category." },
  { icon: CreditCard, title: "Pay once", text: "One cart and one payment with mada, Apple Pay or card, even when your order comes from several stores." },
  { icon: PackageCheck, title: "Track every parcel", text: "Each seller ships their part with tracking, and you follow it all from your orders." },
];

/** Soft per-category tints for the category tiles. */
const TILE_TINTS = [
  "from-primary/15 to-primary/5",
  "from-brand/15 to-brand/5",
  "from-info/15 to-info/5",
  "from-warning/18 to-warning/5",
  "from-success/15 to-success/5",
  "from-danger/12 to-danger/5",
];

export default async function HomePage() {
  const { t, tp, money } = await getI18n();
  let data;
  try {
    const [popular, topRated, newest, categories, stores, reviews] = await Promise.all([
      catalogApi.products({ sort: "popular", limit: 8 }),
      catalogApi.products({ sort: "rating", limit: 4, minRating: "4" }),
      catalogApi.products({ sort: "newest", limit: 8 }),
      catalogApi.categories(),
      catalogApi.stores({ limit: 4 }),
      catalogApi.featuredReviews(),
    ]);
    data = { popular, topRated: topRated.data, newest: newest.data, categories: categories.categories, stores, reviews: reviews.reviews };
  } catch {
    return <BackendDown />;
  }

  const showcase = data.popular.data.filter((p) => p.coverImage).slice(0, 4);
  const productTotal = data.popular.pagination.total;
  const storeTotal = data.stores.pagination.total;

  if (productTotal === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={ShoppingBag}
          title={t("The shop is getting ready")}
          description={t("Sellers are setting up their stores. Open yours and list the first product.")}
          action={<ButtonLink href="/register?role=SUPPLIER" size="sm">{t("Open a store")}</ButtonLink>}
        />
      </div>
    );
  }

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" aria-hidden />
        <div className="absolute -end-40 -top-40 size-[36rem] rounded-full bg-brand-gradient opacity-20 blur-3xl" aria-hidden />
        <div className="absolute -bottom-48 start-1/3 size-[28rem] rounded-full bg-primary opacity-10 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div className="space-y-7">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1 text-xs font-medium shadow-elev backdrop-blur">
              <Sparkles className="size-3.5 text-primary" /> {tp(storeTotal, "{count} independent store, one checkout", "{count} independent stores, one checkout")}
            </span>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              {t("Discover things made and sold by")} <span className="text-brand-gradient">{t("real people.")}</span>
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              {t("Shop from verified Saudi sellers in one place. Pay once with mada or Apple Pay, get free shipping, and track every parcel to your door.")}
            </p>
            <form action="/products" method="get" role="search" className="flex max-w-xl items-center gap-2 rounded-2xl border bg-card p-1.5 shadow-lg">
              <Search className="ms-3 size-5 shrink-0 text-muted-foreground" aria-hidden />
              <input
                name="search"
                type="search"
                placeholder={t("What are you looking for?")}
                aria-label={t("Search products")}
                className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              <button type="submit" className="h-11 shrink-0 rounded-xl bg-brand-gradient px-5 text-sm font-semibold text-primary-foreground transition hover:brightness-110">
                {t("Search")}
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t("Popular:")}</span>
              {data.categories.slice(0, 4).map((c) => (
                <Link key={c.id} href={`/products?category=${c.slug}`} className="rounded-full border bg-card px-3 py-1 text-xs font-medium transition-colors hover:border-primary/40 hover:text-primary">
                  {t(c.name)}
                </Link>
              ))}
            </div>
            <dl className="grid max-w-md grid-cols-3 gap-4 border-t pt-6">
              <div><dt className="text-xs text-muted-foreground">{t("Products")}</dt><dd className="num text-2xl font-semibold">{productTotal}+</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t("Sellers")}</dt><dd className="num text-2xl font-semibold">{storeTotal}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t("Shipping")}</dt><dd className="text-2xl font-semibold">{t("Free")}</dd></div>
            </dl>
          </div>

          {showcase.length >= 3 && (
            <div className="relative mx-auto hidden w-full max-w-lg sm:block" aria-hidden>
              <div className="grid grid-cols-2 gap-4">
                {showcase.map((p, i) => (
                  <Link
                    key={p.id}
                    href={`/products/${p.slug}`}
                    tabIndex={-1}
                    className={`group overflow-hidden rounded-3xl border bg-card shadow-xl transition-transform hover:-translate-y-1 ${i % 2 === 1 ? "translate-y-8" : ""}`}
                  >
                    <div className="relative aspect-[4/5] bg-muted">
                      <Image src={assetUrl(thumbUrl(p.coverImage!))!} alt="" fill priority={i < 2} sizes="240px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    </div>
                    <div className="flex items-center justify-between gap-2 p-3">
                      <p className="truncate text-xs font-medium">{p.name}</p>
                      <p className="num shrink-0 text-xs font-semibold text-primary"><bdi>{money(p.price)}</bdi></p>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="absolute -start-6 top-1/2 flex items-center gap-3 rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur">
                <span className="grid size-9 place-items-center rounded-xl bg-success/15 text-success"><BadgeCheck className="size-5" /></span>
                <div className="text-xs">
                  <p className="font-semibold">{t("Verified reviews")}</p>
                  <p className="text-muted-foreground">{t("Only from real buyers")}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Categories ───────────────────────────────────────────────── */}
      {data.categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <SectionHeader eyebrow={t("Browse")} title={t("Shop by category")} href="/products" linkLabel={t("All products")} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {data.categories.map((c, i) => {
              const Icon = categoryIcon(c.slug);
              return (
                <Link
                  key={c.id}
                  href={`/products?category=${c.slug}`}
                  className={`group relative flex flex-col gap-4 overflow-hidden rounded-2xl border bg-gradient-to-br ${TILE_TINTS[i % TILE_TINTS.length]} p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg`}
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-card text-primary shadow-elev transition-transform group-hover:scale-110">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <p className="font-semibold leading-tight">{t(c.name)}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {c.children.length > 0 ? c.children.map((ch) => t(ch.name)).join(" · ") : t("Explore")}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Best sellers ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <SectionHeader eyebrow={t("Trending")} title={t("Best sellers")} description={t("What shoppers are ordering most right now.")} href="/products?sort=popular" />
        <ProductRail products={data.popular.data} />
      </section>

      {/* ── Promo banners ────────────────────────────────────────────── */}
      <section className="mx-auto grid max-w-7xl gap-4 px-4 pt-16 sm:px-6 md:grid-cols-2">
        <Link href="/products?sort=rating" className="group relative overflow-hidden rounded-3xl bg-brand-gradient p-8 text-primary-foreground shadow-lg">
          <div className="absolute -end-10 -top-10 size-48 rounded-full bg-white/10" aria-hidden />
          <div className="absolute -bottom-16 end-16 size-40 rounded-full bg-white/10" aria-hidden />
          <TrendingUp className="size-8 opacity-90" />
          <h3 className="mt-6 text-2xl font-semibold tracking-tight">{t("Top rated by buyers")}</h3>
          <p className="mt-2 max-w-xs text-sm opacity-90">{t("The products real customers rate highest, all in one place.")}</p>
          <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold">{t("Shop top rated")} <ArrowRight className="rtl:-scale-x-100 size-4 transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" /></span>
        </Link>
        <Link href="/register?role=SUPPLIER" className="group relative overflow-hidden rounded-3xl border bg-card p-8 shadow-elev">
          <div className="absolute inset-0 bg-grid opacity-70" aria-hidden />
          <div className="relative">
            <Store className="size-8 text-primary" />
            <h3 className="mt-6 text-2xl font-semibold tracking-tight">{t("Have something to sell?")}</h3>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">{t("Open a free store, verify with Nafath, and reach customers across the Kingdom.")}</p>
            <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary">{t("Start selling")} <ArrowRight className="rtl:-scale-x-100 size-4 transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" /></span>
          </div>
        </Link>
      </section>

      {/* ── Top rated ────────────────────────────────────────────────── */}
      {data.topRated.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <SectionHeader eyebrow={t("Loved")} title={t("Top rated")} description={t("Four stars and up from verified buyers.")} href="/products?sort=rating" />
          <ProductGrid products={data.topRated} />
        </section>
      )}

      {/* ── Stores ───────────────────────────────────────────────────── */}
      {data.stores.data.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <SectionHeader eyebrow={t("Sellers")} title={t("Featured stores")} description={t("Independent shops you can browse and buy from directly.")} href="/stores" linkLabel={t("All stores")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.stores.data.map((s) => <StoreCard key={s.storeSlug} store={s} />)}
          </div>
        </section>
      )}

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <div className="rounded-3xl border bg-sidebar p-8 sm:p-10">
          <SectionHeader eyebrow={t("How it works")} title={t("Many stores. One simple checkout.")} />
          <ol className="grid gap-8 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative space-y-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-elev"><Icon className="size-5" /></span>
                  <span className="num text-sm font-semibold text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="text-lg font-semibold">{t(title)}</h3>
                <p className="text-sm text-muted-foreground">{t(text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Reviews ──────────────────────────────────────────────────── */}
      {data.reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
          <SectionHeader eyebrow={t("Reviews")} title={t("What buyers are saying")} description={t("Every review comes from a customer who received the product.")} />
          <div className="grid gap-4 md:grid-cols-3">
            {data.reviews.slice(0, 3).map((r) => (
              <figure key={r.id} className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-elev">
                <div className="flex items-center justify-between">
                  <StarRating value={r.rating} size="sm" />
                  <Quote className="size-6 text-primary/30" aria-hidden />
                </div>
                <blockquote className="flex-1 space-y-2">
                  {r.title && <p className="font-semibold">{r.title}</p>}
                  <p className="line-clamp-4 text-sm text-muted-foreground">{r.body}</p>
                </blockquote>
                <figcaption className="flex items-center justify-between gap-3 border-t pt-4 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{r.author[0]}</span>
                    <span className="font-medium">{r.author}</span>
                  </span>
                  <Link href={`/products/${r.product.slug}`} className="truncate text-xs text-muted-foreground hover:text-primary">{r.product.name}</Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── New arrivals ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <SectionHeader eyebrow={t("Just in")} title={t("New arrivals")} href="/products?sort=newest" />
        <ProductGrid products={data.newest} />
      </section>
    </>
  );
}
