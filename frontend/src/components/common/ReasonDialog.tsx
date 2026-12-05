"use client";

import { useState, type ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/I18nProvider";
import { ConfirmDialog } from "./ConfirmDialog";

interface ReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  label?: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  /** Minimum length when a reason is required; 0 makes it optional. */
  minLength?: number;
  initialValue?: string;
  onConfirm: (reason: string) => void;
}

/** A confirm dialog with a text box: suspension reasons, flag reasons, notes. */
export function ReasonDialog({ minLength = 0, label, initialValue = "", onConfirm, ...props }: ReasonDialogProps) {
  const t = useT();
  const [value, setValue] = useState(initialValue);
  const trimmed = value.trim();
  const tooShort = minLength > 0 && trimmed.length < minLength;
  return (
    <ConfirmDialog
      {...props}
      onOpenChange={(open) => {
        if (!open) setValue(initialValue);
        props.onOpenChange(open);
      }}
      onConfirm={() => !tooShort && onConfirm(trimmed)}
    >
      <div className="space-y-2">
        <Label htmlFor="reason-input">
          {label ?? t("Reason")}
          {minLength === 0 && <span className="ms-1 text-muted-foreground">({t("optional")})</span>}
        </Label>
        <Textarea id="reason-input" value={value} onChange={(e) => setValue(e.target.value)} maxLength={500} rows={3} autoFocus />
        {minLength > 0 && (
          <p className="text-xs text-muted-foreground">{t("At least {count} characters.", { count: minLength })}</p>
        )}
      </div>
    </ConfirmDialog>
  );
}
