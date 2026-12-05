"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { EyeOff, MessageSquareText, Star } from "lucide-react";
import type { ReviewablePurchase } from "@marketplace/shared";
import { thumbUrl } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { assetUrl } from "@/config/env";
import { queryKeys } from "@/constants/query-keys";
import { ReviewWriter } from "@/features/reviews/components/ReviewWriter";
import { StarRating } from "@/features/reviews/components/StarRating";
import { reviewsApi } from "@/features/reviews/services/reviewsApi";
import { useI18n } from "@/i18n/I18nProvider";

export default function MyReviewsPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.myReviews, queryFn: async () => (await reviewsApi.mine()).purchases });
  const [editing, setEditing] = useState<ReviewablePurchase | null>(null);
  const { t, date } = useI18n();
  const pending = data?.filter((p) => !p.review && p.product.available) ?? [];
  const written = data?.filter((p) => p.review) ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <PageHeader title={t("My reviews")} description={t("Review products you've received. Your name is shown as first name and last initial.")} />
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
      {isLoading && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>}
      {data && data.length === 0 && (
        <EmptyState
          icon={MessageSquareText}
          title={t("Nothing to review yet")}
          description={t("Once an order is delivered, its products show up here so you can rate them.")}
          action={<ButtonLink href="/orders" size="sm">{t("View my orders")}</ButtonLink>}
        />
      )}

      {pending.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">{t("Waiting for your review")} <Badge tone="brand">{pending.length}</Badge></h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {pending.map((p) => (
              <Card key={p.product.id} className="flex items-center gap-4 p-4">
                <Thumb url={p.product.coverImage} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.product.name}</p>
                  <p className="text-xs text-muted-foreground">{t("Delivered {date}", { date: date(p.deliveredAt) })}</p>
                </div>
                <Button size="sm" onClick={() => setEditing(p)}><Star /> {t("Rate")}</Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      {written.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t("Your reviews")}</h2>
          <div className="space-y-3">
            {written.map((p) => (
              <Card key={p.product.id} className="flex gap-4 p-4">
                <Thumb url={p.product.coverImage} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.product.slug ? <Link href={`/products/${p.product.slug}#reviews`} className="font-medium hover:underline">{p.product.name}</Link> : <span className="font-medium">{p.product.name}</span>}
                    {p.review!.hidden && <Badge tone="warning"><EyeOff className="size-3" /> {t("Hidden by moderators")}</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    <StarRating value={p.review!.rating} />
                    {p.review!.title && <span className="text-sm font-medium">{p.review!.title}</span>}
                  </div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{p.review!.body}</p>
                </div>
                {p.product.available && <Button size="sm" variant="outline" className="self-start" onClick={() => setEditing(p)}>{t("Edit")}</Button>}
              </Card>
            ))}
          </div>
        </section>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <DialogContent title={editing.review ? t("Edit your review") : t("Review {name}", { name: editing.product.name })} size="lg">
            <ReviewWriter productId={editing.product.id} existing={editing.review} onDone={() => setEditing(null)} bare />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function Thumb({ url }: { url: string | null }) {
  const src = url ? assetUrl(thumbUrl(url)) : null;
  return (
    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
      {src && <Image src={src} alt="" fill sizes="64px" className="object-cover" />}
    </div>
  );
}
