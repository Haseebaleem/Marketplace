"use client";

import type { ReactNode } from "react";
import { Dialog as Base } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

export const Dialog = Base.Root;
export const DialogTrigger = Base.Trigger;
export const DialogClose = Base.Close;

interface DialogContentProps {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** chart dialogs: almost full height from tablet size up, the body fills it (phones: the normal dialog) */
  fill?: boolean;
  /** a long action is running: the X button is disabled (the Root"s onOpenChange must also ignore closing) */
  locked?: boolean;
}

const SIZES = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };

export function DialogContent({ title, description, children, footer, className, size = "md", fill, locked }: DialogContentProps) {
  const t = useT();
  return (
    <Base.Portal>
      <Base.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
      <Base.Popup
        className={cn(
          "fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-popover p-0 shadow-2xl",
          "transition-all duration-150 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
          SIZES[size],
          fill && "sm:flex sm:h-[calc(100dvh-3rem)] sm:flex-col",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b px-6 py-4">
          <div className="space-y-1">
            <Base.Title className="text-base font-semibold tracking-tight">{title}</Base.Title>
            {description && <Base.Description className="text-sm text-muted-foreground">{description}</Base.Description>}
          </div>
          <Base.Close aria-label={t("Close")} disabled={locked} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40">
            <X className="size-4" />
          </Base.Close>
        </div>
        <div className={fill ? "max-h-[70vh] overflow-y-auto px-6 py-5 sm:max-h-none sm:min-h-0 sm:flex-1 sm:p-0" : "max-h-[70vh] overflow-y-auto px-6 py-5"}>{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t px-6 py-4">{footer}</div>}
      </Base.Popup>
    </Base.Portal>
  );
}
