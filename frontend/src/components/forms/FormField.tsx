"use client";

import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

interface FormFieldProps {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  action?: ReactNode;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}

/** Label + control + error/hint, wired for screen readers via aria ids. */
export function FormField({ id, label, error, hint, action, optional, className, children }: FormFieldProps) {
  const t = useT();
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>
          {label}
          {optional && <span className="ms-1 font-normal text-muted-foreground">({t("optional")})</span>}
        </Label>
        {action}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger">{t(error)}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** aria props for a control inside <FormField id={id}>. */
export const fieldAria = (id: string, error?: string, hint?: unknown) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});
