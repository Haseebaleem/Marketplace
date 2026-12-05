import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

type Tone = "neutral" | "success" | "danger" | "warning" | "primary" | "brand";

const TONES: Record<Tone, string> = {
  neutral: "text-muted-foreground bg-muted",
  success: "text-success bg-success/12",
  danger: "text-danger bg-danger/12",
  warning: "text-warning bg-warning/15",
  primary: "text-primary bg-primary/12",
  brand: "text-primary-foreground bg-brand-gradient",
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  loading?: boolean;
  href?: string;
}

export function StatCard({ label, value, hint, icon: Icon, tone = "neutral", loading, href }: StatCardProps) {
  const body = (
    <Card className={cn("h-full p-4", href && "transition-colors hover:border-primary/40 hover:bg-accent/40")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          {loading ? (
            <Skeleton className="h-7 w-24" />
          ) : (
            <div className="num text-xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-2xl">{value}</div>
          )}
          {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
        </div>
        {Icon && (
          <div className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONES[tone])}>
            <Icon className="size-[18px]" aria-hidden />
          </div>
        )}
      </div>
    </Card>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}
