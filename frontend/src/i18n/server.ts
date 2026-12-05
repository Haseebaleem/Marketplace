import { cookies } from "next/headers";
import { cache } from "react";
import { CURRENCY_COOKIE, LOCALE_COOKIE, resolveCurrency, resolveLocale } from "./config";
import { makeFormatters } from "./translate";

/** Language, currency and formatters for a server component. */
export const getI18n = cache(async () => {
  const jar = await cookies();
  return makeFormatters(resolveLocale(jar.get(LOCALE_COOKIE)?.value), resolveCurrency(jar.get(CURRENCY_COOKIE)?.value));
});
