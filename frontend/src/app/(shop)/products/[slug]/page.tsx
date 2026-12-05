import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BadgeCheck, ChevronRight, Lock, PackageCheck, RotateCcw, Store, Truck } from "lucide-react";
import { vatPortion, type ProductCard as ProductCardData, type ProductReviewsResponse } from "@marketplace/shared";
import { BackendDown } from "@/components/common/BackendDown";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { assetUrl, env } from "@/config/env";
import { SITE } from "@/constants/site";
import { AddToCart } from "@/features/cart/components/AddToCart";
import { ProductGallery } from "@/features/catalog/components/ProductGallery";
import { ProductRail } from "@/features/catalog/components/ProductCard";
import { RecentlyViewed, TrackRecentlyViewed } from "@/features/catalog/components/RecentlyViewed";
import { catalogApi } from "@/features/catalog/services/catalogApi";
import { ReviewsSection } from "@/features/reviews/components/ReviewsSection";
import { StarRating } from "@/features/reviews/components/StarRating";
import { WishlistButton } from "@/features/wishlist/components/WishlistButton";
import { isNotFound } from "@/services/api-client";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

/** One request per render: generateMetadata and the page share it. */
const loadProduct = cache(async (slug: string) => {
  try {
    return (await catalogApi.product(slug)).product;
  } catch (err) {
    if (isNotFound(err)) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  try {
    const product = await loadProduct((await params).slug);
    const description = product.description.slice(0, 160);
    const image = assetUrl(product.coverImage);
    return {
      title: product.name,
      description,
      alternates: { canonical: `/products/${product.slug}` },
      openGraph: { title: product.name, description, type: "website", ...(image ? { images: [image] } : {}) },
    };
  } catch {
    return { title: (await getI18n()).t("Product") };
  }
}

const empty = <T,>(fallback: T) => (p: Promise<T>) => p.catch(() => fallback);

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { t, tp, money, sar, currency } = await getI18n();
  let product;
  let related: ProductCardData[];
  let together: ProductCardData[];
  let fromStore: ProductCardData[];
  let reviews: ProductReviewsResponse;
  try {
    product = await loadProduct(slug);
    const noReviews: ProductReviewsResponse = {
      data: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      summary: { average: "0.00", count: 0, distribution: [0, 0, 0, 0, 0] },
    };
    // Suggestions are nice to have: one failing must not break the page.
    [related, together, fromStore, reviews] = await Promise.all([
      empty<ProductCardData[]>([])(catalogApi.related(slug).then((r) => r.products)),
      empty<ProductCardData[]>([])(catalogApi.boughtTogether(slug).then((r) => r.products)),
      product.store
        ? empty<ProductCardData[]>([])(catalogApi.products({ store: product.store.storeSlug, sort: "popular", limit: 5 }).then((r) => r.data))
        : Promise.resolve([]),
      empty(noReviews)(catalogApi.reviews(slug)),
    ]);
  } catch (err) {
    // notFound() throws a special error that must propagate.
    if (err && typeof err === "object" && "digest" in err) throw err;
    return <BackendDown />;
  }

  const moreFromStore = fromStore.filter((p) => p.id !== product.id).slice(0, 4);
  const shown = new Set([product.id, ...together.map((p) => p.id), ...moreFromStore.map((p) => p.id)]);
  const alsoLike = related.filter((p) => !shown.has(p.id)).slice(0, 8);
  const rating = Number(product.ratingAvg);
  const lowStock = product.stock > 0 && product.stock <= 5;
  const card: ProductCardData = {
    id: product.id, name: product.name, slug: product.slug, price: product.price, stock: product.stock,
    coverImage: product.coverImage, category: product.category,
    store: product.store ? { storeName: product.store.storeName, storeSlug: product.store.storeSlug } : null,
    ratingAvg: product.ratingAvg, ratingCount: product.ratingCount, createdAt: product.createdAt,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images.map((i) => assetUrl(i.url)),
    url: `${env.SITE_URL}/products/${product.slug}`,
    ...(product.store ? { brand: { "@type": "Brand", name: product.store.storeName } } : {}),
    ...(product.ratingCount > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.ratingAvg, reviewCount: product.ratingCount } }
      : {}),
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "SAR",
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <TrackRecentlyViewed product={card} />

      <nav className="mb-6 flex flex-wrap items-center gap-1 text-xs text-muted-foreground" aria-label={t("Breadcrumb")}>
        <Link href="/" className="hover:text-foreground">{t("Home")}</Link>
        <ChevronRight className="rtl:-scale-x-100 size-3" />
        <Link href="/products" className="hover:text-foreground">{t("Shop")}</Link>
        {product.categoryPath.map((c) => (
          <span key={c.id} className="flex items-center gap-1">
            <ChevronRight className="rtl:-scale-x-100 size-3" />
            <Link href={`/products?category=${c.slug}`} className="hover:text-foreground">{t(c.name)}</Link>
          </span>
        ))}
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <ProductGallery images={product.images} name={product.name} />

        <div className="space-y-6">
          <div className="space-y-3">
            {product.store && (
              <Link href={`/stores/${product.store.storeSlug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <Store className="size-4" /> {product.store.storeName}
              </Link>
            )}
            <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>
            <a href="#reviews" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
              {product.ratingCount > 0 ? (
                <>
                  <StarRating value={rating} size="md" />
                  <span className="num font-medium text-foreground">{rating.toFixed(1)}</span>
                  <span className="underline-offset-4 hover:underline">{tp(product.ratingCount, "{count} review", "{count} reviews")}</span>
                </>
              ) : (
                <span className="underline-offset-4 hover:underline">{t("No reviews yet")}</span>
              )}
            </a>
          </div>

          <div className="space-y-1.5 border-y py-5">
            <div className="flex flex-wrap items-center gap-3">
              <p className="num text-4xl font-semibold tracking-tight"><bdi>{money(product.price)}</bdi></p>
              {product.stock === 0 ? (
                <Badge tone="danger">{t("Out of stock")}</Badge>
              ) : lowStock ? (
                <Badge tone="warning">{t("Only {count} left, order soon", { count: product.stock })}</Badge>
              ) : (
                <Badge tone="success">{t("In stock")}</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("Includes VAT of {amount}", { amount: sar(vatPortion(product.price)) })}
              {currency !== "SAR" && <> · {t("Charged as {amount}", { amount: sar(product.price) })}</>}
            </p>
          </div>

          <p className="line-clamp-4 text-sm leading-relaxed text-muted-foreground">{product.description}</p>

          <AddToCart
            productId={product.id}
            stock={product.stock}
            aside={<WishlistButton productId={product.id} productName={product.name} variant="outline" />}
          />

          <ul className="grid gap-3 rounded-2xl border bg-sidebar p-4 text-sm sm:grid-cols-2">
            <li className="flex items-start gap-3">
              <Truck className="mt-0.5 size-5 shrink-0 text-primary" />
              <span><span className="block font-medium">{t("Free shipping")}</span><span className="text-xs text-muted-foreground">{t("Shipped by the seller with tracking")}</span></span>
            </li>
            <li className="flex items-start gap-3">
              <RotateCcw className="mt-0.5 size-5 shrink-0 text-primary" />
              <span><span className="block font-medium">{t("{count}-day returns", { count: SITE.returnDays })}</span><span className="text-xs text-muted-foreground"><Link href="/shipping-returns" className="hover:underline">{t("See the policy")}</Link></span></span>
            </li>
            <li className="flex items-start gap-3">
              <Lock className="mt-0.5 size-5 shrink-0 text-primary" />
              <span><span className="block font-medium">{t("Secure payment")}</span><span className="text-xs text-muted-foreground">{t("mada, Visa, Mastercard and Apple Pay")}</span></span>
            </li>
            <li className="flex items-start gap-3">
              <PackageCheck className="mt-0.5 size-5 shrink-0 text-primary" />
              <span><span className="block font-medium">{t("Order tracking")}</span><span className="text-xs text-muted-foreground">{t("Follow every parcel from your orders")}</span></span>
            </li>
          </ul>

          {product.store && (
            <Link
              href={`/stores/${product.store.storeSlug}`}
              className="group flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-elev transition-colors hover:border-primary/40"
            >
              <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-muted ring-1 ring-border">
                {product.store.logoUrl && <Image src={assetUrl(product.store.logoUrl)!} alt="" fill sizes="48px" className="object-cover" />}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{t("Sold and shipped by")}</p>
                <p className="flex items-center gap-1 truncate font-semibold">{product.store.storeName} <BadgeCheck className="size-4 text-primary" aria-label={t("Verified with Nafath")} /></p>
                {product.store.description && <p className="line-clamp-1 text-xs text-muted-foreground">{product.store.description}</p>}
              </div>
              <span className="ms-auto flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                {t("Visit store")} <ChevronRight className="rtl:-scale-x-100 size-4 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
              </span>
            </Link>
          )}
        </div>
      </div>

      {together.length > 0 && (
        <section className="mt-16">
          <SectionHeader eyebrow={t("Goes well with")} title={t("Frequently bought together")} description={t("Other products shoppers ordered with this one.")} />
          <ProductRail products={together} />
        </section>
      )}

      <div className="mt-16 grid gap-12 lg:grid-cols-[1fr_340px]">
        <section id="description" className="scroll-mt-40 space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">{t("Product details")}</h2>
          <p className="whitespace-pre-line leading-relaxed text-foreground/90">{product.description}</p>
        </section>
        <aside className="h-fit rounded-2xl border bg-card p-5 shadow-elev">
          <h3 className="mb-3 font-semibold">{t("At a glance")}</h3>
          <dl className="divide-y text-sm">
            <div className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{t("Category")}</dt><dd className="text-end"><Link href={`/products?category=${product.category.slug}`} className="hover:text-primary">{t(product.category.name)}</Link></dd></div>
            {product.store && <div className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{t("Seller")}</dt><dd className="text-end">{product.store.storeName}</dd></div>}
            <div className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{t("Availability")}</dt><dd>{product.stock > 0 ? t("{count} in stock", { count: product.stock }) : t("Out of stock")}</dd></div>
            <div className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{t("Shipping")}</dt><dd>{t("Free")}</dd></div>
            <div className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{t("Returns")}</dt><dd>{t("{count} days", { count: SITE.returnDays })}</dd></div>
          </dl>
        </aside>
      </div>

      <div className="mt-16 border-t pt-12">
        <ReviewsSection slug={product.slug} productId={product.id} initial={reviews} />
      </div>

      {moreFromStore.length > 0 && product.store && (
        <section className="mt-16">
          <SectionHeader title={t("More from {store}", { store: product.store.storeName })} href={`/stores/${product.store.storeSlug}`} linkLabel={t("Visit store")} />
          <ProductRail products={moreFromStore} />
        </section>
      )}

      {alsoLike.length > 0 && (
        <section className="mt-16">
          <SectionHeader title={t("You may also like")} href={`/products?category=${product.category.slug}`} linkLabel={t("More in {category}", { category: t(product.category.name) })} />
          <ProductRail products={alsoLike.slice(0, 4)} />
        </section>
      )}

      <RecentlyViewed excludeId={product.id} />
    </div>
  );
}
