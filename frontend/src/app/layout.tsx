import { env } from "@/config/env";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/noto-sans-arabic";
import "@/styles/globals.css";
import { themeBootScript } from "@/hooks/useTheme";
import { getI18n } from "@/i18n/server";
import { AppProviders } from "./providers/AppProviders";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  const name = t("Marketplace");
  return {
    metadataBase: new URL(env.SITE_URL),
    title: { default: name, template: `%s · ${name}` },
    description: t("Multi-vendor marketplace: independent sellers, one checkout."),
    openGraph: { locale: locale === "ar" ? "ar_SA" : "en_SA" },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7fbfb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1217" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, currency, dir } = await getI18n();
  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before the first paint (no white flash in dark mode). */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body suppressHydrationWarning>
        <div className="root">
          <AppProviders locale={locale} currency={currency}>{children}</AppProviders>
        </div>
      </body>
    </html>
  );
}
