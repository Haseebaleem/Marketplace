"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { useMemo } from "react";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
}

/**
 * Single-value select with a search box in the popup (every dropdown in the app is searchable).
 * Same API as before: value / onChange / options. Built on Base UI Combobox ("input inside popup").
 */
export function Select({ value, onChange, options, placeholder: placeholderProp, className, disabled, id, ...rest }: SelectProps) {
  const t = useT();
  const placeholder = placeholderProp ?? t("Select…");
  const current = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);
  return (
    <Combobox.Root<SelectOption>
      items={options}
      value={current}
      onValueChange={(o) => { if (o) onChange(o.value); }}
      itemToStringLabel={(o) => o.label}
      isItemEqualToValue={(a, b) => a.value === b.value}
      disabled={disabled}
    >
      <Combobox.Trigger
        id={id}
        aria-label={rest["aria-label"]}
        aria-invalid={rest["aria-invalid"] || undefined}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-start text-sm shadow-xs",
          "focus-visible:outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15",
          "data-[disabled]:opacity-50 aria-[invalid=true]:border-danger", className,
        )}
      >
        <span className={cn("min-w-0 truncate", !current && "text-muted-foreground")}>{current?.label ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} align="start" className="z-50">
          <Combobox.Popup aria-label={rest["aria-label"] ?? placeholder}
            className="w-[max(var(--anchor-width),12rem)] max-w-[var(--available-width)] overflow-hidden rounded-xl border bg-popover shadow-xl outline-none">
            <div className="relative border-b p-1.5">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Combobox.Input placeholder={t("Search…")} aria-label={t("Search options")}
                className="h-8 w-full rounded-md bg-transparent ps-7 pe-2 text-sm outline-none placeholder:text-muted-foreground" />
            </div>
            <Combobox.Empty><div className="px-3 py-3 text-sm text-muted-foreground">{t("Nothing found.")}</div></Combobox.Empty>
            <Combobox.List className="max-h-64 overflow-y-auto p-1 outline-none data-[empty]:p-0">
              {(o: SelectOption) => (
                <Combobox.Item key={o.value} value={o}
                  className="flex cursor-default items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm outline-none select-none data-[highlighted]:bg-accent">
                  <span className="min-w-0 truncate">{o.label}</span>
                  <Combobox.ItemIndicator><Check className="size-4 text-primary" /></Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
