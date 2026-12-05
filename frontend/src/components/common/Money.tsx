"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

/** A SAR amount, shown in the visitor's currency. */
export function Money({ value, className, charged = false }: { value: string | number | null | undefined; className?: string; charged?: boolean }) {
  const { money, sar } = useI18n();
  return <bdi className={cn("num whitespace-nowrap", className)}>{charged ? sar(value) : money(value)}</bdi>;
}
