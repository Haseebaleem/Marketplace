import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import type { DisplayCurrency, Locale } from "@marketplace/shared";
import { I18nProvider } from "@/i18n/I18nProvider";

/** Renders inside the language/currency provider the app layout normally supplies. */
export const renderI18n = (ui: ReactElement, locale: Locale = "en", currency: DisplayCurrency = "SAR") =>
  render(<I18nProvider locale={locale} currency={currency}>{ui}</I18nProvider>);
