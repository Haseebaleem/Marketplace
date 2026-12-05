"use client";

import { create } from "zustand";
import type { Tour, TourStep } from "./tours";

/** The first matching element that is on screen (not display:none, not zero-size). */
export const findTarget = (target: TourStep["target"]): HTMLElement | null => {
  if (!target) return null;
  for (const selector of Array.isArray(target) ? target : [target]) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
};

interface TourState {
  /** The tour showing now, or null. */
  activeId: string | null;
  /** Its steps whose element is on this screen. */
  steps: TourStep[];
  index: number;
  start: (tour: Tour) => void;
  go: (delta: number) => void;
  stop: () => void;
}

export const useTourStore = create<TourState>()((set, get) => ({
  activeId: null,
  steps: [],
  index: 0,
  start: (tour) => {
    const steps = tour.steps.filter((s) => !s.target || findTarget(s.target));
    if (steps.length > 0) set({ activeId: tour.id, steps, index: 0 });
  },
  go: (delta) => {
    const { index, steps, activeId } = get();
    const next = index + delta;
    if (next >= steps.length) {
      if (activeId) markTourSeen(activeId);
      set({ activeId: null, steps: [], index: 0 });
    } else set({ index: Math.max(0, next) });
  },
  stop: () => set({ activeId: null, steps: [], index: 0 }),
}));

const SEEN_PREFIX = "mp:tour:seen:";
const OFF_KEY = "mp:tour:off";

/** Browser storage can be blocked (private mode); tours then simply show again. */
const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
};

export const tourSeen = (id: string) => read(SEEN_PREFIX + id) !== null;
export const markTourSeen = (id: string) => write(SEEN_PREFIX + id, new Date().toISOString());
export const toursOff = () => read(OFF_KEY) === "1";
export const setToursOff = (off: boolean) => write(OFF_KEY, off ? "1" : null);
