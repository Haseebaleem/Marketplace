"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { ProductCard as ProductCardData } from "@marketplace/shared";
import { SectionHeader } from "@/components/common/SectionHeader";
import { STORAGE_KEYS } from "@/constants/storage";
import { useT } from "@/i18n/I18nProvider";
import { ProductRail } from "./ProductCard";

const MAX = 12;
const EVENT = "marketplace:recent";

const read = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEYS.recentlyViewed);
  } catch {
    return null;
  }
};

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
};

const parse = (raw: string | null): ProductCardData[] => {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) ? (list as ProductCardData[]).filter((p) => p && typeof p.slug === "string") : [];
  } catch {
    return [];
  }
};

/** Remembers the product being viewed (this browser only, nothing is sent anywhere). */
export function TrackRecentlyViewed({ product }: { product: ProductCardData }) {
  useEffect(() => {
    const list = [product, ...parse(read()).filter((p) => p.id !== product.id)].slice(0, MAX);
    try {
      localStorage.setItem(STORAGE_KEYS.recentlyViewed, JSON.stringify(list));
      window.dispatchEvent(new Event(EVENT));
    } catch {
      // Private mode or storage full: just don't remember.
    }
  }, [product]);
  return null;
}

/** "Recently viewed" rail; hidden until there is something to show. */
export function RecentlyViewed({ excludeId, title }: { excludeId?: string; title?: string }) {
  const t = useT();
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const products = useMemo(() => parse(raw).filter((p) => p.id !== excludeId).slice(0, 4), [raw, excludeId]);
  if (products.length === 0) return null;
  return (
    <section className="mt-16">
      <SectionHeader title={title ?? t("Recently viewed")} />
      <ProductRail products={products} />
    </section>
  );
}
