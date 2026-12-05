"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import type { PublicStore } from "@marketplace/shared";
import { assetUrl } from "@/config/env";
import { RatingInline } from "@/features/reviews/components/StarRating";
import { useT } from "@/i18n/I18nProvider";

export function StoreCard({ store }: { store: PublicStore }) {
  const logo = assetUrl(store.logoUrl);
  const t = useT();
  return (
    <Link
      href={`/stores/${store.storeSlug}`}
      className="group flex h-full min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5 shadow-elev transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="flex items-center gap-3">
        <div className="relative size-12 shrink-0 overflow-hidden sm:size-14 rounded-xl bg-muted ring-1 ring-border">
          {logo ? <Image src={logo} alt="" fill sizes="56px" className="object-cover" /> : (
            <span className="grid size-full place-items-center text-lg font-semibold text-primary">{store.storeName[0]}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{store.storeName}</p>
          {store.ratingAvg ? <RatingInline avg={store.ratingAvg} count={store.ratingCount} /> : <p className="text-xs text-muted-foreground">{t("New seller")}</p>}
        </div>
        <ChevronRight className="rtl:-scale-x-100 ms-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
      </div>
      {store.description && <p className="line-clamp-2 text-sm text-muted-foreground">{store.description}</p>}
      <p className="mt-auto flex items-center gap-1.5 text-xs text-muted-foreground">
        <Package className="size-3.5" /> {t("{count} products", { count: store.productCount })}
      </p>
    </Link>
  );
}
