import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ icon: Icon, title, description, action }: {
  icon?: LucideIcon; title: string; description?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-grid px-6 py-14 text-center">
      {Icon && (
        <div className="grid size-11 place-items-center rounded-xl bg-card shadow-elev">
          <Icon className="size-5 text-primary" aria-hidden />
        </div>
      )}
      <div className="space-y-1">
        <div className="text-sm font-semibold">{title}</div>
        {description && <div className="max-w-sm text-sm text-muted-foreground">{description}</div>}
      </div>
      {action}
    </div>
  );
}
