import type { MetadataRoute } from "next";
import type { CategoryNode } from "@marketplace/shared";
import { env } from "@/config/env";
import { catalogApi } from "@/features/catalog/services/catalogApi";

// Rebuilt at most once an hour.
export const revalidate = 3600;

const MAX_PAGES = 20; // 20 × 60 = 1,200 products; split the sitemap beyond that.

const categorySlugs = (nodes: CategoryNode[]): string[] => nodes.flatMap((n) => [n.slug, ...categorySlugs(n.children)]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = env.SITE_URL;
  const entries: MetadataRoute.Sitemap = [
    { url: `${site}/`, changeFrequency: "daily", priority: 1 },
    { url: `${site}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${site}/stores`, changeFrequency: "weekly", priority: 0.6 },
    ...["/about", "/contact", "/faq", "/shipping-returns", "/track-order", "/terms", "/privacy"].map(
      (path): MetadataRoute.Sitemap[number] => ({ url: `${site}${path}`, changeFrequency: "monthly", priority: 0.3 }),
    ),
  ];
  try {
    const { categories } = await catalogApi.categories();
    for (const slug of categorySlugs(categories)) {
      entries.push({ url: `${site}/products?category=${slug}`, changeFrequency: "daily", priority: 0.6 });
    }
    const stores = new Set<string>();
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await catalogApi.products({ page, limit: 60, sort: "newest" });
      for (const p of res.data) {
        entries.push({ url: `${site}/products/${p.slug}`, changeFrequency: "weekly", priority: 0.8 });
        if (p.store) stores.add(p.store.storeSlug);
      }
      if (page >= res.pagination.totalPages) break;
    }
    for (const slug of stores) entries.push({ url: `${site}/stores/${slug}`, changeFrequency: "weekly", priority: 0.5 });
  } catch {
    // API down: still serve the static entries rather than failing the sitemap.
  }
  return entries;
}
