"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { cn } from "@/utils/cn";

/** Requests that finish faster than this never show the bar (warm cache hits). */
const SHOW_DELAY_MS = 150;
/** Safety cap: the bar never hangs around longer than this. */
const MAX_MS = 15_000;

/** Path + query of an in-app link the user clicked (plain left click), else null. */
function clickedTarget(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || a.target === "_blank" || a.hasAttribute("download")) return null;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const target = url.pathname + url.search;
  return target === window.location.pathname + window.location.search ? null : target;
}

/**
 * Thin brand-gradient bar at the top of the page. It starts on a link click
 * (App Router keeps the old page on screen until the new one is ready),
 * finishes when the URL changes, and also covers any TanStack Query fetch or
 * mutation that takes longer than 150 ms.
 */
export function TopLoadingBar() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const here = query ? `${pathname}?${query}` : pathname;
  const fetching = useIsFetching();
  const mutating = useIsMutating();

  // The URL the user clicked away from; navigation is over once the URL differs.
  const [leaving, setLeaving] = useState<string | null>(null);
  const [slowRequest, setSlowRequest] = useState(false);
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);

  // 1. a click on an in-app link to another page
  useEffect(() => {
    let cap: number | undefined;
    const onClick = (e: MouseEvent) => {
      if (!clickedTarget(e)) return;
      setLeaving(window.location.pathname + window.location.search);
      window.clearTimeout(cap);
      cap = window.setTimeout(() => setLeaving(null), MAX_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.clearTimeout(cap);
    };
  }, []);
  const navigating = leaving !== null && leaving === here;

  // 2. requests: debounced so cache hits don't flash the bar
  const busyRequests = fetching + mutating > 0;
  useEffect(() => {
    if (!busyRequests) return;
    const t = window.setTimeout(() => setSlowRequest(true), SHOW_DELAY_MS);
    return () => {
      window.clearTimeout(t);
      setSlowRequest(false);
    };
  }, [busyRequests]);

  const busy = navigating || (busyRequests && slowRequest);

  // 3. animate: creep towards 85% while busy, then fill and fade out
  useEffect(() => {
    if (busy) {
      const start = window.requestAnimationFrame(() => {
        setVisible(true);
        setWidth((w) => Math.max(w, 12));
      });
      const creep = window.setInterval(() => setWidth((w) => (w < 85 ? w + (85 - w) * 0.12 : w)), 180);
      return () => {
        window.cancelAnimationFrame(start);
        window.clearInterval(creep);
      };
    }
    if (!visible) return;
    const fill = window.requestAnimationFrame(() => setWidth(100));
    const hide = window.setTimeout(() => {
      setVisible(false);
      setWidth(0);
    }, 250);
    return () => {
      window.cancelAnimationFrame(fill);
      window.clearTimeout(hide);
    };
  }, [busy, visible]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5" aria-hidden>
      <div
        className={cn(
          "h-full bg-brand-gradient shadow-[0_0_10px_var(--brand)] transition-[width,opacity] duration-200 ease-out",
          visible ? "opacity-100" : "opacity-0",
        )}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
