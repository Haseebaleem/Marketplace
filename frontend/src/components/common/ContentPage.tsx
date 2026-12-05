import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getI18n } from "@/i18n/server";

export interface ContentSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Hero band for the static pages (about, help, legal). */
export async function PageHero({ eyebrow, title, description, children }: { eyebrow: string; title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  const { t } = await getI18n();
  return (
    <section className="relative overflow-hidden border-b bg-sidebar">
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" aria-hidden />
      <div className="absolute -end-24 -top-24 size-80 rounded-full bg-brand-gradient opacity-15 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-7xl space-y-4 px-4 py-12 sm:px-6 sm:py-16">
        <nav className="flex items-center gap-1 text-xs text-muted-foreground" aria-label={t("Breadcrumb")}>
          <Link href="/" className="hover:text-foreground">{t("Home")}</Link>
          <ChevronRight className="rtl:-scale-x-100 size-3" />
          <span>{eyebrow}</span>
        </nav>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        {description && <p className="max-w-2xl text-lg text-muted-foreground">{description}</p>}
        {children}
      </div>
    </section>
  );
}

/** Long-form page with a sticky table of contents (terms, privacy, returns). */
export async function ContentPage({ eyebrow, title, description, updated, sections, note }: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  updated?: string;
  sections: ContentSection[];
  note?: ReactNode;
}) {
  const { t, date } = await getI18n();
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} description={description}>
        {updated && <p className="text-sm text-muted-foreground">{t("Last updated {date}", { date: date(updated) })}</p>}
      </PageHero>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-36 space-y-1 text-sm" aria-label={t("On this page")}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("On this page")}</p>
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">{s.title}</a>
            ))}
          </nav>
        </aside>
        <article className="max-w-3xl space-y-10">
          {note}
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-40 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight"><span className="num me-2 text-primary">{i + 1}.</span>{s.title}</h2>
              <div className="space-y-3 leading-relaxed text-foreground/85 [&_a]:font-medium [&_a]:text-primary [&_a:hover]:underline [&_li]:ms-5 [&_li]:list-disc [&_ul]:space-y-1.5">{s.body}</div>
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
