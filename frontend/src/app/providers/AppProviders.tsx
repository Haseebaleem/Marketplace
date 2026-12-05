"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { TopLoadingBar } from "@/components/layout/TopLoadingBar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useTheme } from "@/hooks/useTheme";
import type { DisplayCurrency, Locale } from "@marketplace/shared";
import { I18nProvider, useI18n } from "@/i18n/I18nProvider";

function ThemedToaster() {
  const { resolved } = useTheme();
  const { dir } = useI18n();
  // Plain card toasts (white in light, dark in dark): the type shows in the icon's colour.
  return (
    <Toaster
      position={dir === "rtl" ? "top-left" : "top-right"}
      dir={dir}
      theme={resolved}
      closeButton
      gap={10}
      toastOptions={{ className: "app-toast" }}
    />
  );
}

export function AppProviders({ children, locale, currency }: { children: ReactNode; locale: Locale; currency: DisplayCurrency }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
        },
      }),
  );

  const hydrate = useAuthStore((s) => s.hydrate);
  useEffect(() => hydrate(), [hydrate]);

  return (
    <QueryClientProvider client={client}>
      <I18nProvider locale={locale} currency={currency}>
      <TooltipProvider>
        {/* useSearchParams() inside the bar needs a Suspense boundary during prerender. */}
        <Suspense fallback={null}>
          <TopLoadingBar />
        </Suspense>
        {children}
        <ThemedToaster />
      </TooltipProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
