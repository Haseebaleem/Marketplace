"use client";

import { useRef, type PointerEvent } from "react";
import Image from "next/image";
import { cn } from "@/utils/cn";

/**
 * Fills its (relative, sized) parent. With a mouse, hovering magnifies the
 * area under the pointer; touch screens keep the plain image. The pointer
 * position is written to CSS variables, so moving doesn't re-render React.
 */
export function ZoomImage({ src, alt, sizes, priority, scale = 2.5, className }: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  scale?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const place = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--zx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
    el.style.setProperty("--zy", `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
  };
  const enter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    place(e);
    ref.current?.setAttribute("data-zoom", "");
  };
  const leave = () => ref.current?.removeAttribute("data-zoom");

  return (
    <div
      ref={ref}
      onPointerEnter={enter}
      onPointerMove={place}
      onPointerLeave={leave}
      className={cn("group/zoom absolute inset-0 overflow-hidden [@media(pointer:fine)]:cursor-zoom-in", className)}
      style={{ ["--zs" as string]: scale }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        draggable={false}
        className="origin-[var(--zx,50%)_var(--zy,50%)] object-cover transition-transform duration-200 ease-out group-data-[zoom]/zoom:scale-[var(--zs)]"
      />
    </div>
  );
}
