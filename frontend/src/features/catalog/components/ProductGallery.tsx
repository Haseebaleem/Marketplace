"use client";

import { useState } from "react";
import Image from "next/image";
import type { ProductImageView } from "@marketplace/shared";
import { thumbUrl } from "@marketplace/shared";
import { assetUrl } from "@/config/env";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { ZoomImage } from "./ZoomImage";

/** `sizes`: the main image's rendered width (it is shown zoomed, so ask for a large file). */
export function ProductGallery({ images, name, sizes = "(min-width: 1024px) 60vw, 100vw", priority = true }: {
  images: ProductImageView[];
  name: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  const t = useT();
  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border bg-muted shadow-elev">
        {current && (
          <ZoomImage key={current.id} src={assetUrl(current.url)!} alt={name} priority={priority} sizes={sizes} />
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              className={cn(
                "relative aspect-square overflow-hidden rounded-lg border-2 bg-muted transition-opacity",
                i === active ? "border-primary" : "border-transparent opacity-75 hover:opacity-100",
              )}
              aria-label={t("Show image {n}", { n: i + 1 })}
              aria-current={i === active}
            >
              <Image src={assetUrl(thumbUrl(img.url))!} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
