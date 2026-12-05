import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import type { CategoryNode } from "@marketplace/shared";
import { SiteFooter } from "@/components/layout/shop/SiteFooter";
import { SiteHeader } from "@/components/layout/shop/SiteHeader";
import { catalogApi } from "@/features/catalog/services/catalogApi";

/** Navigation should never take the page down: no categories just means a shorter menu. */
const loadCategories = async (): Promise<CategoryNode[]> => {
  try {
    return (await catalogApi.navCategories()).categories;
  } catch {
    return [];
  }
};

export async function ShopLayout({ children }: { children: ReactNode }) {
  // Render per request so the menu is never frozen from build time (when the
  // API may not be reachable). The category fetch itself is cached for 5 minutes.
  await connection();
  const categories = await loadCategories();
  return (
    <div className="flex min-h-screen flex-col">
      {/* The search box reads useSearchParams: it needs a Suspense boundary. */}
      <Suspense fallback={<div className="h-[7.5rem] border-b" />}>
        <SiteHeader categories={categories} />
      </Suspense>
      <main className="flex-1">{children}</main>
      <SiteFooter categories={categories} />
    </div>
  );
}
