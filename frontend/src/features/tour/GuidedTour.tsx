"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { findTour } from "./tours";
import { findTarget, markTourSeen, setToursOff, tourSeen, toursOff, useTourStore } from "./tour.store";

const PAD = 6;
const GAP = 12;

type Rect = { top: number; left: number; width: number; height: number };
const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

/**
 * Step-by-step page tours, like the ones in phone apps: the page dims, the
 * part being explained is lit up, and a card says what it is and what to do.
 * Each seller and admin page has its own tour (see tours.ts). It starts by
 * itself the first time a page is opened and replays from the "?" button.
 */
export function GuidedTour() {
  const pathname = usePathname();
  const { t, locale, dir } = useI18n();
  const activeId = useTourStore((s) => s.activeId);
  const steps = useTourStore((s) => s.steps);
  const index = useTourStore((s) => s.index);
  const start = useTourStore((s) => s.start);
  const go = useTourStore((s) => s.go);
  const stop = useTourStore((s) => s.stop);

  const [rect, setRect] = useState<Rect | null>(null);
  const [pop, setPop] = useState<{ top: number; left: number; width: number } | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  // Auto-start once per page, after the page has had a moment to load its data.
  useEffect(() => {
    stop();
    const page = findTour(pathname);
    if (!page || tourSeen(page.id) || toursOff()) return;
    const timer = window.setTimeout(() => {
      if (!useTourStore.getState().activeId) start(page);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [pathname, start, stop]);

  const step = activeId ? steps[index] : undefined;
  const total = steps.length;

  const close = useCallback(() => {
    if (activeId) markTourSeen(activeId);
    stop();
  }, [activeId, stop]);

  // Bring the step's element into view, then follow it while the page scrolls.
  useEffect(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (el) el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    let raf = 0;
    let last: Rect | null = null;
    const tick = () => {
      const node = findTarget(step.target);
      const r = node?.getBoundingClientRect();
      const next = r ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
      if (!sameRect(last, next)) {
        last = next;
        setRect(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  // Place the card next to the lit-up part: below it, else above, else docked at the bottom.
  useLayoutEffect(() => {
    if (!step || !popRef.current) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(360, vw - 24);
    const h = popRef.current.offsetHeight;
    if (!rect) {
      setPop({ top: Math.max(12, (vh - h) / 2), left: (vw - width) / 2, width });
      return;
    }
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), vw - width - 12);
    if (rect.top + rect.height + GAP + h <= vh - 12) setPop({ top: rect.top + rect.height + GAP, left, width });
    else if (rect.top - GAP - h >= 12) setPop({ top: rect.top - GAP - h, left, width });
    else setPop({ top: vh - h - 12, left: (vw - width) / 2, width });
  }, [rect, step, index]);

  useEffect(() => {
    if (step) nextRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (!step) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
      const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
      if (e.key === forward) go(1);
      if (e.key === back) go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, close, go, dir]);

  if (!step || typeof document === "undefined") return null;
  const text = (v: { en: string; ar: string }) => (locale === "ar" ? v.ar : v.en);
  const last = index === total - 1;

  return createPortal(
    <div className="fixed inset-0 z-[70]" dir={dir}>
      {/* Blocks the page while the tour is open. */}
      <div className="absolute inset-0" aria-hidden />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute rounded-xl ring-2 ring-primary/80 transition-all duration-300 ease-out",
          !rect && "opacity-0",
        )}
        style={{
          ...(rect ?? { top: window.innerHeight / 2, left: window.innerWidth / 2, width: 0, height: 0 }),
          boxShadow: "0 0 0 9999px rgb(10 14 25 / 0.62)",
        }}
      />
      {!rect && <div aria-hidden className="absolute inset-0" style={{ background: "rgb(10 14 25 / 0.62)" }} />}
      <div
        ref={popRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute rounded-2xl border bg-popover p-4 text-popover-foreground shadow-2xl transition-[top,left] duration-300 ease-out"
        style={pop ? { top: pop.top, left: pop.left, width: pop.width } : { visibility: "hidden", top: 0, left: 0, width: 340 }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="num text-[11px] font-medium tracking-wide text-primary uppercase">
            {t("Step {current} of {total}", { current: index + 1, total })}
          </p>
          <button type="button" onClick={close} className="-m-1 grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent" aria-label={t("Close tour")}>
            <X className="size-4" />
          </button>
        </div>
        <h2 id={titleId} className="mt-1 text-base font-semibold">{text(step.title)}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text(step.body)}</p>
        <div className="mt-3 flex items-center gap-1" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-primary" : "w-1.5 bg-border")} />
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          {index === 0 ? (
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
              onClick={() => {
                setToursOff(true);
                close();
              }}
            >
              {t("Don't show tours automatically")}
            </button>
          ) : (
            <Button size="sm" variant="ghost" data-tour-back onClick={() => go(-1)}>{t("Back")}</Button>
          )}
          <div className="flex gap-2">
            {!last && <Button size="sm" variant="outline" data-tour-skip onClick={close}>{t("Skip")}</Button>}
            <Button ref={nextRef} size="sm" data-tour-next onClick={() => go(1)}>{last ? t("Got it") : t("Next")}</Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
