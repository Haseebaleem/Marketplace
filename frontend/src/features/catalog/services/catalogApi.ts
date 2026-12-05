import type {
  CategoryNode,
  FeaturedReview,
  Paginated,
  ProductCard,
  ProductReviewsResponse,
  PublicProductDetail,
  PublicStore,
} from "@marketplace/shared";
import { env } from "@/config/env";
import { apiFetch, toQuery } from "@/services/api-client";

export interface BrowseParams {
  search?: string;
  category?: string;
  store?: string;
  minPrice?: string;
  inStock?: string;
  minRating?: string;
  maxPrice?: string;
  sort?: string;
  page?: string | number;
  limit?: number;
}

/**
 * Public catalogue. Called from server components (SSR for SEO), so it goes
 * through the server API URL, sends no token and is never cached.
 */
const publicGet = <T,>(path: string) =>
  apiFetch<T>(path, { baseUrl: env.SERVER_API_URL, token: null, cache: "no-store" });

/** From the browser (e.g. the quick view): the public API address, cacheable. */
export const catalogBrowserApi = {
  product: (slug: string) => apiFetch<{ product: PublicProductDetail }>(`/products/${encodeURIComponent(slug)}`, { token: null }),
};

export const catalogApi = {
  products: (params: BrowseParams) => publicGet<Paginated<ProductCard>>(`/products${toQuery({ ...params })}`),
  product: (slug: string) => publicGet<{ product: PublicProductDetail }>(`/products/${encodeURIComponent(slug)}`),
  related: (slug: string) => publicGet<{ products: ProductCard[] }>(`/products/${encodeURIComponent(slug)}/related`),
  store: (slug: string, params: BrowseParams) =>
    publicGet<{ store: PublicStore; products: Paginated<ProductCard> }>(`/stores/${encodeURIComponent(slug)}${toQuery({ ...params })}`),
  categories: () => publicGet<{ categories: CategoryNode[] }>("/categories"),
  /** Navigation menus: cached for a few minutes instead of fetched on every page. */
  navCategories: () =>
    apiFetch<{ categories: CategoryNode[] }>("/categories", { baseUrl: env.SERVER_API_URL, token: null, next: { revalidate: 300 } }),
  stores: (params: { page?: string | number; limit?: number; search?: string } = {}) =>
    publicGet<Paginated<PublicStore>>(`/stores${toQuery({ ...params })}`),
  boughtTogether: (slug: string) => publicGet<{ products: ProductCard[] }>(`/products/${encodeURIComponent(slug)}/bought-together`),
  reviews: (slug: string, params: { page?: number; sort?: string; rating?: number } = {}) =>
    publicGet<ProductReviewsResponse>(`/products/${encodeURIComponent(slug)}/reviews${toQuery({ ...params })}`),
  featuredReviews: () => publicGet<{ reviews: FeaturedReview[] }>("/reviews/featured"),
};

/** Same list from the browser (seller product form). */
export const fetchCategories = () => apiFetch<{ categories: CategoryNode[] }>("/categories", { token: null });
