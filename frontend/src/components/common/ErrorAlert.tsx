import { AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
import { errorMessage } from "@/services/api-client";

/** Inline error for a failed request; renders nothing when there is no error. */
export function ErrorAlert({ error, fallback, action }: { error: unknown; fallback?: string; action?: ReactNode }) {
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/30 bg-danger/8 px-4 py-3 text-sm text-danger">
      <AlertCircle className="size-4 shrink-0" />
      <span className="flex-1">{errorMessage(error, fallback)}</span>
      {action}
    </div>
  );
}
