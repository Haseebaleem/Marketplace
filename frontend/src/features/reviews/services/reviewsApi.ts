import type { ProductReviewsResponse, ReviewablePurchase, ReviewEligibility, ReviewInput, ReviewView } from "@marketplace/shared";
import { apiFetch, toQuery } from "@/services/api-client";

export interface ReviewQuery {
  page?: number;
  sort?: "newest" | "highest" | "lowest";
  rating?: number;
}

export const reviewsApi = {
  forProduct: (slug: string, params: ReviewQuery) =>
    apiFetch<ProductReviewsResponse>(`/products/${encodeURIComponent(slug)}/reviews${toQuery({ ...params })}`, { token: null }),
  eligibility: (productId: string) => apiFetch<ReviewEligibility>(`/buyer/reviews/eligibility/${productId}`),
  mine: () => apiFetch<{ purchases: ReviewablePurchase[] }>("/buyer/reviews"),
  save: (input: ReviewInput) => apiFetch<{ review: ReviewView & { hidden: boolean } }>("/buyer/reviews", { method: "POST", body: input }),
  remove: (productId: string) => apiFetch<void>(`/buyer/reviews/${productId}`, { method: "DELETE" }),
};
