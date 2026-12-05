"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Inbox, Mail, RotateCcw, UserRound } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/constants/query-keys";
import { adminApi } from "@/features/admin/services/adminApi";
import { errorMessage } from "@/services/api-client";
import { useI18n } from "@/i18n/I18nProvider";

const STATUS = [
  { value: "false", label: "Open" },
  { value: "true", label: "Resolved" },
  { value: "", label: "All messages" },
];

export default function AdminMessagesPage() {
  const qc = useQueryClient();
  const { t, dateTime } = useI18n();
  const [filters, setFilters] = useState({ page: 1, resolved: "false" });
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.adminMessages(filters),
    queryFn: () => adminApi.messages(filters),
    placeholderData: (prev) => prev,
  });
  const resolve = useMutation({
    mutationFn: ({ id, resolved }: { id: string; resolved: boolean }) => adminApi.setMessageResolved(id, resolved),
    onSuccess: (_res, { resolved }) => {
      toast.success(resolved ? t("Marked as resolved") : t("Reopened"));
      void qc.invalidateQueries({ queryKey: ["admin", "messages"] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Messages")}
        description={t("Questions sent through the contact form. Reply by email, then mark them resolved.")}
        actions={data && <Badge tone={data.openCount > 0 ? "warning" : "success"}>{t("{count} open", { count: data.openCount })}</Badge>}
      />
      <Select className="w-44" value={filters.resolved} onChange={(resolved) => setFilters({ page: 1, resolved })} options={STATUS.map((o) => ({ ...o, label: t(o.label) }))} aria-label={t("Status")} />
      <ErrorAlert error={error} action={<Button size="sm" variant="outline" onClick={() => refetch()}>{t("Retry")}</Button>} />
      {isLoading && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}</div>}
      {data && data.data.length === 0 && <EmptyState icon={Inbox} title={filters.resolved === "false" ? t("Inbox zero") : t("No messages")} description={filters.resolved === "false" ? t("Every message has been handled.") : undefined} />}
      <div className="space-y-3">
        {data?.data.map((m) => (
          <Card data-tour="list-item" key={m.id} className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">{m.subject}</p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{m.name}</span>
                  <bdi>{m.email}</bdi>
                  {m.fromAccount && <Badge tone="info"><UserRound className="size-3" /> {t("Signed in")}</Badge>}
                  <span>· {dateTime(m.createdAt)}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <ButtonLink size="sm" variant="outline" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}><Mail /> {t("Reply")}</ButtonLink>
                <Button
                  size="sm"
                  variant={m.resolved ? "ghost" : "success"}
                  loading={resolve.isPending && resolve.variables?.id === m.id}
                  onClick={() => resolve.mutate({ id: m.id, resolved: !m.resolved })}
                >
                  {m.resolved ? <><RotateCcw /> {t("Reopen")}</> : <><CheckCircle2 /> {t("Resolve")}</>}
                </Button>
              </div>
            </div>
            <p className="whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">{m.message}</p>
          </Card>
        ))}
      </div>
      <Pagination pagination={data?.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
    </div>
  );
}
