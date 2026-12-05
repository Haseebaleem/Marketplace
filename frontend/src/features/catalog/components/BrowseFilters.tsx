"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dialog as Drawer } from "@base-ui/react/dialog";
import { ChevronDown, SlidersHorizontal, Star, X } from "lucide-react";
import { displayToSar, sarToDisplay, type CategoryNode, type DisplayCurrency } from "@marketplace/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { findCategoryName } from "../utils/categories";

export const SORT_OPTIONS = [
  { value: "popular", label: "Best selling" },
  { value: "newest", label: "Newest" },
  { value: "rating", label: "Top rated" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name_asc", label: "Name: A–Z" },
];

/** Round numbers in the shopper's currency; the URL (and the API) always holds SAR. */
const PRICE_PRESETS: Record<DisplayCurrency, Array<[number | null, number | null]>> = {
  SAR: [[null, 100], [100, 500], [500, 2000], [2000, null]],
  USD: [[null, 25], [25, 100], [100, 500], [500, null]],
};

const toSarParam = (value: number | null, currency: DisplayCurrency) =>
  value === null ? "" : String(Math.round(displayToSar(value, currency) * 100) / 100);

/** SAR from the URL → the number to show in the price inputs. */
const toDisplayInput = (sar: string, currency: DisplayCurrency) =>
  sar ? String(Math.round(sarToDisplay(Number(sar), currency) * 100) / 100) : "";

const FILTER_KEYS = ["category", "minPrice", "maxPrice", "minRating", "inStock", "search"] as const;

/** Filters live in the URL, so results are shareable and server-rendered. Any change resets to page 1. */
function useFilterParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const push = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : (pathname ?? "/products"), { scroll: false });
  };
  return { params, push, pathname, router };
}

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b py-4 last:border-0">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-sm font-semibold" aria-expanded={open}>
        {title}
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}

function CategoryTree({ nodes, active, onPick, depth = 0 }: { nodes: CategoryNode[]; active: string; onPick: (slug: string) => void; depth?: number }) {
  const t = useT();
  return (
    <ul className={cn("space-y-0.5", depth > 0 && "ms-3 border-s ps-2")}>
      {nodes.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            onClick={() => onPick(n.slug)}
            aria-current={active === n.slug}
            className={cn(
              "w-full rounded-md px-2 py-1.5 text-start text-sm transition-colors hover:bg-accent",
              active === n.slug ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(n.name)}
          </button>
          {n.children.length > 0 && <CategoryTree nodes={n.children} active={active} onPick={onPick} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

/** The filter panel: sidebar on desktop, drawer content on phones. */
export function BrowseFilters({ categories, hideCategory = false, onApplied }: { categories: CategoryNode[]; hideCategory?: boolean; onApplied?: () => void }) {
  const { params, push } = useFilterParams();
  const { t, money, currency } = useI18n();
  const urlMin = params.get("minPrice") ?? "";
  const urlMax = params.get("maxPrice") ?? "";
  const [minPrice, setMinPrice] = useState(toDisplayInput(urlMin, currency));
  const [maxPrice, setMaxPrice] = useState(toDisplayInput(urlMax, currency));
  const syncKey = `${urlMin}|${urlMax}|${currency}`;
  const [synced, setSynced] = useState(syncKey);
  if (synced !== syncKey) {
    setSynced(syncKey);
    setMinPrice(toDisplayInput(urlMin, currency));
    setMaxPrice(toDisplayInput(urlMax, currency));
  }
  /** "SAR 100" rather than "SAR 100.00" on the round preset buttons. */
  const whole = (sar: string) => money(sar).replace(/[.,]00(?=\D*$)/, "");
  const presetLabel = (min: number | null, max: number | null) => {
    const lo = whole(toSarParam(min, currency));
    const hi = whole(toSarParam(max, currency));
    if (min === null) return t("Under {price}", { price: hi });
    if (max === null) return t("{price} & up", { price: lo });
    return `${lo} – ${hi}`;
  };
  const apply = (updates: Record<string, string>) => {
    push(updates);
    onApplied?.();
  };
  const category = params.get("category") ?? "";
  const minRating = params.get("minRating") ?? "";
  const inStock = params.get("inStock") === "true";

  return (
    <div className="rounded-2xl border bg-card px-4 shadow-elev">
      {!hideCategory && (
        <Section title={t("Category")}>
          <button
            type="button"
            onClick={() => apply({ category: "" })}
            className={cn("mb-0.5 w-full rounded-md px-2 py-1.5 text-start text-sm hover:bg-accent", !category ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground")}
          >
            {t("All categories")}
          </button>
          <CategoryTree nodes={categories} active={category} onPick={(slug) => apply({ category: slug })} />
        </Section>
      )}

      <Section title={t("Price")}>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS[currency].map(([lo, hi]) => {
            const p = { min: toSarParam(lo, currency), max: toSarParam(hi, currency) };
            const active = urlMin === p.min && urlMax === p.max;
            return (
              <button
                key={`${lo}-${hi}`}
                type="button"
                onClick={() => apply(active ? { minPrice: "", maxPrice: "" } : { minPrice: p.min, maxPrice: p.max })}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs transition-colors",
                  active ? "border-primary bg-primary/10 font-medium text-primary" : "hover:border-primary/40",
                )}
              >
                <bdi>{presetLabel(lo, hi)}</bdi>
              </button>
            );
          })}
        </div>
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            apply({
              minPrice: minPrice ? toSarParam(Number(minPrice), currency) : "",
              maxPrice: maxPrice ? toSarParam(Number(maxPrice), currency) : "",
            });
          }}
        >
          <Input type="number" min={0} step="0.01" placeholder={t("Min")} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} aria-label={t("Minimum price")} className="num h-8" />
          <span className="text-muted-foreground">–</span>
          <Input type="number" min={0} step="0.01" placeholder={t("Max")} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} aria-label={t("Maximum price")} className="num h-8" />
          <Button type="submit" variant="secondary" size="sm" className="shrink-0">{t("Go")}</Button>
        </form>
      </Section>

      <Section title={t("Customer rating")}>
        <div className="space-y-0.5">
          {[4, 3, 2].map((r) => {
            const active = minRating === String(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => apply({ minRating: active ? "" : String(r) })}
                aria-pressed={active}
                className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent", active && "bg-primary/10 font-medium text-primary")}
              >
                <span className="flex gap-0.5" aria-hidden>
                  {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-3.5", i <= r ? "fill-warning text-warning" : "fill-border text-border")} />)}
                </span>
                {t("& up")}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title={t("Availability")}>
        <label className="flex cursor-pointer items-center gap-2.5 px-2 text-sm">
          <Checkbox checked={inStock} onCheckedChange={(v) => apply({ inStock: v ? "true" : "" })} />
          {t("In stock only")}
        </label>
      </Section>
    </div>
  );
}

/** Sort, mobile filter button and removable chips for every active filter. */
export function CatalogToolbar({ categories, total, hideCategory = false }: { categories: CategoryNode[]; total: number; hideCategory?: boolean }) {
  const { params, push, pathname, router } = useFilterParams();
  const [open, setOpen] = useState(false);
  const { t, tp, money } = useI18n();
  const sort = params.get("sort") ?? "newest";

  const chips: Array<{ key: string; label: string; clear: Record<string, string> }> = [];
  const category = params.get("category");
  if (category && !hideCategory) chips.push({ key: "category", label: t(findCategoryName(categories, category) ?? category), clear: { category: "" } });
  const min = params.get("minPrice");
  const max = params.get("maxPrice");
  if (min || max) chips.push({ key: "price", label: min && max ? `${money(min)} – ${money(max)}` : min ? t("From {price}", { price: money(min) }) : t("Up to {price}", { price: money(max!) }), clear: { minPrice: "", maxPrice: "" } });
  const rating = params.get("minRating");
  if (rating) chips.push({ key: "rating", label: `${rating}★ ${t("& up")}`, clear: { minRating: "" } });
  if (params.get("inStock") === "true") chips.push({ key: "stock", label: t("In stock"), clear: { inStock: "" } });
  const search = params.get("search");
  if (search) chips.push({ key: "search", label: `“${search}”`, clear: { search: "" } });
  const activeCount = FILTER_KEYS.filter((k) => params.get(k) && !(hideCategory && k === "category")).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{tp(total, "{count} result", "{count} results")}</p>
        <div className="flex items-center gap-2">
          <Drawer.Root open={open} onOpenChange={setOpen}>
            <Drawer.Trigger className="inline-flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-accent lg:hidden">
              <SlidersHorizontal className="size-4" /> {t("Filters")}
              {activeCount > 0 && <span className="num grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{activeCount}</span>}
            </Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
              <Drawer.Popup className="fixed inset-y-0 end-0 z-50 flex w-[88vw] max-w-sm flex-col bg-background shadow-2xl transition-transform data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full rtl:data-[ending-style]:-translate-x-full rtl:data-[starting-style]:-translate-x-full">
                <div className="flex h-14 items-center justify-between border-b px-4">
                  <Drawer.Title className="font-semibold">{t("Filters")}</Drawer.Title>
                  <Drawer.Close className="grid size-9 place-items-center rounded-lg hover:bg-accent" aria-label={t("Close filters")}><X className="size-5" /></Drawer.Close>
                </div>
                <div className="flex-1 overflow-y-auto p-4">
                  <BrowseFilters categories={categories} hideCategory={hideCategory} />
                </div>
                <div className="flex gap-2 border-t p-4">
                  <Button variant="outline" className="flex-1" onClick={() => { router.push(pathname ?? "/products"); setOpen(false); }}>{t("Clear all")}</Button>
                  <Button className="flex-1" onClick={() => setOpen(false)}>{tp(total, "Show {count} result", "Show {count} results")}</Button>
                </div>
              </Drawer.Popup>
            </Drawer.Portal>
          </Drawer.Root>
          <label htmlFor="f-sort" className="hidden text-sm text-muted-foreground sm:block">{t("Sort by")}</label>
          <Select id="f-sort" className="w-44" value={sort} onChange={(v) => push({ sort: v === "newest" ? "" : v })} options={SORT_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} />
        </div>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => push(c.clear)}
              className="inline-flex items-center gap-1 rounded-full border bg-card py-1 ps-3 pe-2 text-xs font-medium transition-colors hover:border-danger/40 hover:text-danger"
              aria-label={t("Remove filter {name}", { name: c.label })}
            >
              {c.label} <X className="size-3.5" />
            </button>
          ))}
          <button type="button" onClick={() => router.push(pathname ?? "/products")} className="text-xs font-medium text-primary hover:underline">
            {t("Clear all")}
          </button>
        </div>
      )}
    </div>
  );
}
