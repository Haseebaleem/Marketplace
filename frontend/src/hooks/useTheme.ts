"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useUiStore } from "@/store/ui.store";

const QUERY = "(prefers-color-scheme: dark)";

const subscribe = (onChange: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
};

/** Applies the chosen theme to <html> and follows the OS when set to "system". */
export function useTheme() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const systemDark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  const resolved: "light" | "dark" = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }, [resolved]);

  return { theme, resolved, setTheme };
}

/**
 * Runs before the first paint (inlined in <head>) so a dark-mode user never
 * sees a white flash while React hydrates.
 */
export const themeBootScript = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  "marketplace.ui",
)})||"{}");var t=(s.state&&s.state.theme)||"system";var d=t==="dark"||(t==="system"&&matchMedia(${JSON.stringify(
  QUERY,
)}).matches);if(d)document.documentElement.classList.add("dark")}catch(e){}})();`;
