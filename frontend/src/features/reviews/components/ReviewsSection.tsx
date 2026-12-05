"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BadgeCheck, EyeOff, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import type { ProductReviewsResponse, ReviewView } from "@marketplace/shared";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { Pagination } from "@/components/common/Pagination";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { queryKeys } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { errorMessage } from "@/services/api-client";
import { cn } from "@/utils/cn";
import { useI18n } from "@/i18n/I18nProvider";
import { reviewsApi, type ReviewQuery } from "../services/reviewsApi";
import { ReviewWriter } from "./ReviewWriter";
import { StarRating } from "./StarRating";

const SORTS = [
  { value: "newest", label: "Most recent" },
  { value: "highest", label: "Highest rated" },
  { value: "lowest", label: "Lowest rated" },
];

export function ReviewCard({ review, footer }: { review: ReviewView; footer?: React.ReactNode }) {
  const { t, date } = useI18n();
  return (
    <article className="space-y-2 py-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <StarRating value={review.rating} />
        {review.title && <h4 className="font-semibold">{review.title}</h4>}
      </div>
      <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">{review.body}</p>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{review.author}</span>
        <span className="inline-flex items-center gap-1 text-success"><BadgeCheck className="size-3.5" /> {t("Verified purchase")}</span>
        <span>· {date(review.createdAt)}{review.updatedAt !== review.createdAt && ` (${t("edited")})`}</span>
      </p>
      {footer}
    </article>
  );
}

function Summary({ data, active, onRating }: { data: ProductReviewsResponse["summary"]; active?: number; onRating: (r?: number) => void }) {
  const avg = Number(data.average);
  const { t, tp } = useI18n();
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <p className="num text-5xl font-semibold tracking-tight">{avg.toFixed(1)}</p>
        <div className="space-y-1">
          <StarRating value={avg} size="md" />
          <p className="text-sm text-muted-foreground">{tp(data.count, "Based on {count} review", "Based on {count} reviews")}</p>
        </div>
      </div>
      <ul className="space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const n = data.distribution[star - 1] ?? 0;
          const pct = data.count ? Math.round((n / data.count) * 100) : 0;
          return (
            <li key={star}>
              <button
                type="button"
                disabled={n === 0}
                onClick={() => onRating(active === star ? undefined : star)}
                aria-pressed={active === star}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-1.5 py-1 text-sm transition-colors enabled:hover:bg-accent disabled:opacity-50",
                  active === star && "bg-primary/10",
                )}
              >
                <span className="w-14 shrink-0 whitespace-nowrap text-start text-muted-foreground">{t("{count} stars", { count: star })}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-warning" style={{ width: `${pct}%` }} />
                </span>
                <span className="num w-9 shrink-0 text-end text-muted-foreground">{pct}%</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** What the signed-in visitor can do here: write, edit, or why they can't. */
function ReviewAction({ productId }: { productId: string }) {
  const pathname = usePathname();
  const qc = useQueryClient();
  const { user } = useCurrentUser();
  const isBuyer = user?.role === "BUYER";
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { t } = useI18n();
  const eligibility = useQuery({
    queryKey: queryKeys.reviewEligibility(productId),
    queryFn: () => reviewsApi.eligibility(productId),
    enabled: isBuyer,
  });
  const remove = useMutation({
    mutationFn: () => reviewsApi.remove(productId),
    onSuccess: () => {
      toast.success(t("Review deleted"));
      setConfirmDelete(false);
      void qc.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (!user) {
    return (
      <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
        {t("Bought this?")} <Link href={`/login?next=${encodeURIComponent(`${pathname}#reviews`)}`} className="font-medium text-primary hover:underline">{t("Sign in")}</Link>{" "}
        {t("to review it once your order is delivered.")}
      </p>
    );
  }
  if (!isBuyer || !eligibility.data) return null;
  const { canReview, review } = eligibility.data;

  if (editing) return <ReviewWriter productId={productId} existing={review} onDone={() => setEditing(false)} />;
  if (review) {
    return (
      <div className="rounded-2xl border bg-primary/5 px-5">
        <ReviewCard
          review={review}
          footer={
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="me-auto text-xs font-medium text-primary">{t("Your review")}</span>
              {review.hidden && <span className="inline-flex items-center gap-1 text-xs text-warning"><EyeOff className="size-3.5" /> {t("Hidden by our moderators")}</span>}
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> {t("Edit")}</Button>
              <Button size="sm" variant="ghost" className="text-danger" onClick={() => setConfirmDelete(true)}><Trash2 /> {t("Delete")}</Button>
            </div>
          }
        />
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={t("Delete your review?")}
          description={t("It will be removed from this product page.")}
          confirmLabel={t("Delete")}
          danger
          loading={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      </div>
    );
  }
  if (canReview) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-primary/5 p-5">
        <div>
          <p className="font-semibold">{t("How was it?")}</p>
          <p className="text-sm text-muted-foreground">{t("Your order was delivered. Share your experience with other shoppers.")}</p>
        </div>
        <Button onClick={() => setEditing(true)}><MessageSquareText /> {t("Write a review")}</Button>
      </div>
    );
  }
  return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{t("You can review this product after an order with it is delivered.")}</p>;
}

export function ReviewsSection({ slug, productId, initial }: { slug: string; productId: string; initial: ProductReviewsResponse }) {
  const [query, setQuery] = useState<ReviewQuery>({ page: 1, sort: "newest" });
  const isInitial = query.page === 1 && query.sort === "newest" && !query.rating;
  const { data = initial, error, isFetching } = useQuery({
    queryKey: queryKeys.productReviews(slug, query),
    queryFn: () => reviewsApi.forProduct(slug, query),
    initialData: isInitial ? initial : undefined,
    placeholderData: keepPreviousData,
    staleTime: isInitial ? 30_000 : 0,
  });
  const summary = data.summary;
  const { t } = useI18n();

  return (
    <section id="reviews" className="scroll-mt-40">
      <h2 className="mb-6 text-2xl font-semibold tracking-tight">{t("Customer reviews")}</h2>
      <div className="grid gap-10 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          {summary.count > 0 ? (
            <Summary data={summary} active={query.rating} onRating={(rating) => setQuery({ ...query, rating, page: 1 })} />
          ) : (
            <div className="space-y-1">
              <p className="font-semibold">{t("No reviews yet")}</p>
              <p className="text-sm text-muted-foreground">{t("Reviews come only from buyers who received this product.")}</p>
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <ReviewAction productId={productId} />
          {summary.count > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <p className="text-sm text-muted-foreground">
                  {query.rating ? <>{t("Showing {count}-star reviews", { count: query.rating })} · <button type="button" className="font-medium text-primary hover:underline" onClick={() => setQuery({ ...query, rating: undefined, page: 1 })}>{t("Show all")}</button></> : <>{t("Showing all reviews")}</>}
                </p>
                <Select className="w-44" value={query.sort ?? "newest"} onChange={(v) => setQuery({ ...query, sort: v as ReviewQuery["sort"], page: 1 })} options={SORTS.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Sort reviews")} />
              </div>
              <ErrorAlert error={error} />
              <div className={cn("divide-y transition-opacity", isFetching && "opacity-60")}>
                {data.data.map((r) => <ReviewCard key={r.id} review={r} />)}
              </div>
              <Pagination pagination={data.pagination} onPage={(page) => setQuery({ ...query, page })} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
