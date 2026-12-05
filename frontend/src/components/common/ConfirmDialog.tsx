"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { useT } from "@/i18n/I18nProvider";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, danger, loading, onConfirm, children }: ConfirmDialogProps) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(v) => !loading && onOpenChange(v)}>
      <DialogContent
        size="sm"
        title={title}
        description={description}
        locked={loading}
        footer={
          <>
            <DialogClose render={<Button variant="outline" disabled={loading} />}>{t("Cancel")}</DialogClose>
            <Button variant={danger ? "danger" : "default"} loading={loading} onClick={onConfirm}>{confirmLabel ?? t("Confirm")}</Button>
          </>
        }
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
