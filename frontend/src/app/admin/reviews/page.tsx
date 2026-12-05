"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, EyeOff, MessageSquareText } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { SearchForm } from "@/features/admin/components/SearchForm";
import { adminApi } from "@/features/admin/services/adminApi";
import { StarRating } from "@/features/reviews/components/StarRating";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const VISIBILITY = [
  { value: "", label: "All reviews" },
  { value: "false", label: "Visible" },
  { value: "true", label: "Hidden" },
];

export default function AdminReviewsPage() {
  const qc = useQueryClient();
  const { t, dateTime } = useI18n();
  const [filters, setFilters] = useState({ page: 1, hidden: "", search: "" });
  const update = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.adminReviews(filters),
    queryFn: () => adminApi.reviews(filters),
    placeholderData: (prev) => prev,
  });
  const toggle = useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => adminApi.setReviewHidden(id, hidden),
    onSuccess: (_res, { hidden }) => {
      toast.success(hidden ? t("Review hidden and removed from the rating") : t("Review visible again"));
      void qc.invalidateQueries({ queryKey: ["admin", "reviews"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("Reviews")} description={t("Hide reviews that are abusive, off-topic or contain personal data. Hidden reviews stop counting toward the product rating.")} />
      <div className="flex flex-wrap gap-3" data-tour="filters">
        <SearchForm placeholder={t("Search text, product or buyer email…")} onSearch={(search) => update({ search })} />
        <Select className="w-40" value={filters.hidden} onChange={(hidden) => update({ hidden })} options={VISIBILITY.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Visibility")} />
      </div>
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
      {isLoading && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>}
      {data && data.data.length === 0 && <EmptyState icon={MessageSquareText} title={t("No reviews match")} />}
      <div className="space-y-3">
        {data?.data.map((r) => (
          <Card data-tour="list-item" key={r.id} className={`space-y-2 p-4 ${r.hidden ? "opacity-70" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StarRating value={r.rating} />
                  {r.title && <span className="font-medium">{r.title}</span>}
                  {r.hidden && <Badge tone="warning">{t("Hidden")}</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  <Link href={`/products/${r.product.slug}`} className="font-medium text-foreground hover:underline">{r.product.name}</Link>
                  {" · "}{r.buyer.name} (<bdi>{r.buyer.email}</bdi>) · {dateTime(r.createdAt)}
                </p>
              </div>
              <Button
                size="sm"
                variant={r.hidden ? "outline" : "ghost"}
                className={r.hidden ? "" : "text-danger"}
                loading={toggle.isPending && toggle.variables?.id === r.id}
                onClick={() => toggle.mutate({ id: r.id, hidden: !r.hidden })}
              >
                {r.hidden ? <><Eye /> {t("Show")}</> : <><EyeOff /> {t("Hide")}</>}
              </Button>
            </div>
            <p className="whitespace-pre-line text-sm text-foreground/90">{r.body}</p>
          </Card>
        ))}
      </div>
      <Pagination pagination={data?.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
    </div>
  );
}
