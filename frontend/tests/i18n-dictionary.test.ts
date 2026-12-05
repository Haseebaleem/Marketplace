import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { ORDER_STATUS_LABEL, ORDER_STATUS_OPTIONS } from "@/features/orders/utils/status";
import { FOOTER_LINKS, SITE } from "@/constants/site";
import { ar, type ArEntry } from "@/i18n/ar";
import { translate, translatePlural } from "@/i18n/translate";

const SRC = join(__dirname, "..", "src");

/** Pages whose English and Arabic text are written side by side instead of through t(). */
const BILINGUAL_PAGES = ["app/(shop)/terms/", "app/(shop)/privacy/", "app/(shop)/shipping-returns/", "app/(shop)/faq/"];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Shown as-is in every language: a language's name is written in that language. */
const UNTRANSLATED = new Set(["English"]);

const STRING = String.raw`"((?:[^"\\]|\\.)*)"`;
const unescape = (s: string) => JSON.parse(`"${s}"`) as string;

/** Every English key the UI asks for, with the file it was found in. */
function collectKeys() {
  const keys = new Map<string, string>();
  const add = (key: string, file: string) => {
    if (!keys.has(key)) keys.set(key, file);
  };
  for (const path of sourceFiles(SRC)) {
    const file = relative(SRC, path);
    if (file.startsWith("i18n/")) continue;
    const text = readFileSync(path, "utf8");
    // t("…") and translate(locale, "…")
    for (const m of text.matchAll(new RegExp(String.raw`(?<![\w.])t\(\s*${STRING}`, "g"))) add(unescape(m[1]!), file);
    // tp(count, "one", "other"): Arabic keeps all its forms under the "other" text.
    for (const m of text.matchAll(new RegExp(String.raw`(?<![\w.])tp\([^,]+,\s*${STRING},\s*${STRING}`, "g"))) add(unescape(m[2]!), file);
    // Labels kept in arrays and passed through t(label) when rendered.
    if (/useI18n|useT\b|getI18n/.test(text) && !BILINGUAL_PAGES.some((p) => file.startsWith(p))) {
      for (const m of text.matchAll(new RegExp(String.raw`\b(?:label|title|text):\s*${STRING}`, "g"))) add(unescape(m[1]!), file);
      for (const m of text.matchAll(/(?:ROLE_LABEL|PAYMENT_STATUS_LABEL)[^=]*=\s*\{([^}]*)\}/g)) {
        for (const v of m[1]!.matchAll(new RegExp(String.raw`:\s*${STRING}`, "g"))) add(unescape(v[1]!), file);
      }
    }
  }
  Object.values(ORDER_STATUS_LABEL).forEach((v) => add(v, "features/orders/utils/status.ts"));
  ORDER_STATUS_OPTIONS.forEach((o) => add(o.label, "features/orders/utils/status.ts"));
  FOOTER_LINKS.forEach((g) => [g.title, ...g.links.map((l) => l.label)].forEach((v) => add(v, "constants/site.ts")));
  add(SITE.supportHours, "constants/site.ts");
  return keys;
}

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const forms = (e: ArEntry) => (typeof e === "string" ? [e] : Object.values(e).filter((v): v is string => typeof v === "string"));

describe("Arabic dictionary", () => {
  const keys = collectKeys();

  it("finds the UI's strings", () => {
    expect(keys.size).toBeGreaterThan(400);
  });

  it("has an Arabic entry for every English string the UI uses", () => {
    const missing = [...keys].filter(([k]) => /[A-Za-z]/.test(k) && !UNTRANSLATED.has(k) && !(k in ar)).map(([k, f]) => `${f}: ${k}`);
    expect(missing).toEqual([]);
  });

  it("keeps every {placeholder} of the English text", () => {
    const broken = Object.entries(ar).flatMap(([en, entry]) =>
      forms(entry)
        .filter((text) => {
          const want = vars(en);
          const got = vars(text);
          // A plural form may spell the number out ("منتج واحد"), dropping {count}.
          return !(got.every((v) => want.includes(v)) && want.filter((v) => v !== "count").every((v) => got.includes(v)));
        })
        .map((text) => `${en} → ${text}`),
    );
    expect(broken).toEqual([]);
  });

  it("picks Arabic plural forms by count", () => {
    const one = "{count} item";
    const other = "{count} items";
    expect(translatePlural("en", 1, one, other)).toBe("1 item");
    expect(translatePlural("en", 3, one, other)).toBe("3 items");
    expect(translatePlural("ar", 1, one, other)).not.toContain("1");
    expect(translatePlural("ar", 3, one, other)).toContain("3");
    expect(translatePlural("ar", 11, one, other)).toContain("11");
  });

  it("fills variables and falls back to English for unknown keys", () => {
    expect(translate("ar", "Delete “{name}”?", { name: "X" })).toBe("حذف «X»؟");
    expect(translate("ar", "not a real key {n}", { n: 2 })).toBe("not a real key 2");
  });
});
