"use client";

import { useEffect, useMemo, useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { MAX_PRODUCT_IMAGES } from "@marketplace/shared";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { shrinkImage } from "@/utils/shrinkImage";

const FIVE_MB = 5 * 1024 * 1024;
/** Photos larger than this are rejected before shrinking (shrinking a huge file is slow). */
const MAX_ORIGINAL = 25 * 1024 * 1024;
const ACCEPT = /^image\/(jpeg|png|webp)$/;

/** Controlled picker for new product images with local previews. */
export function ImageUploader({ files, onChange, existingCount = 0 }: {
  files: File[]; onChange: (files: File[]) => void; existingCount?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { t } = useI18n();
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const remaining = MAX_PRODUCT_IMAGES - existingCount - files.length;

  const add = async (incoming: FileList | null) => {
    if (!incoming) return;
    const picked = Array.from(incoming);
    if (inputRef.current) inputRef.current.value = "";
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const original of picked) {
      if (accepted.length >= remaining) {
        rejected.push(`${original.name}: ${t("image limit reached")}`);
        continue;
      }
      if (!ACCEPT.test(original.type)) {
        rejected.push(`${original.name}: ${t("use JPG, PNG or WebP")}`);
        continue;
      }
      if (original.size > MAX_ORIGINAL) {
        rejected.push(`${original.name}: ${t("larger than 5 MB")}`);
        continue;
      }
      const file = await shrinkImage(original);
      if (file.size > FIVE_MB) rejected.push(`${original.name}: ${t("larger than 5 MB")}`);
      else accepted.push(file);
    }
    if (accepted.length) onChange([...files, ...accepted]);
    if (rejected.length) toast.error(t("Some files were skipped"), { description: rejected.join("\n") });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {previews.map((url, i) => (
          <div key={url} className="group relative aspect-square overflow-hidden rounded-lg border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview */}
            <img src={url} alt={t("New image {n}", { n: i + 1 })} className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-background/90 opacity-0 shadow-elev transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              aria-label={t("Remove new image {n}", { n: i + 1 })}
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
        {remaining > 0 && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed text-muted-foreground transition-colors hover:border-primary/50 hover:bg-accent hover:text-foreground"
          >
            <ImagePlus className="size-5" />
            <span className="text-xs">{t("Add image")}</span>
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void add(e.target.files)} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t("JPG, PNG or WebP up to 5 MB.")} {t("{used} of {max} used.", { used: existingCount + files.length, max: MAX_PRODUCT_IMAGES })}
        </p>
        {files.length > 0 && <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>{t("Clear")}</Button>}
      </div>
    </div>
  );
}
