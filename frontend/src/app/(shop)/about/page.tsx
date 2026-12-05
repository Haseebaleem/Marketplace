import type { Metadata } from "next";
import { HeartHandshake, Leaf, ShieldCheck, Store } from "lucide-react";
import { PageHero } from "@/components/common/ContentPage";
import { SectionHeader } from "@/components/common/SectionHeader";
import { ButtonLink } from "@/components/ui/button";
import { catalogApi } from "@/features/catalog/services/catalogApi";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("About us"), description: t("Why we built a marketplace for independent sellers.") };
}
export const revalidate = 3600;

const VALUES = [
  { icon: Store, title: "Independent first", text: "Every product comes from a Nafath-verified seller running their own store, not from a warehouse of look-alike listings." },
  { icon: ShieldCheck, title: "Honest by design", text: "Stock is reserved when you order, and only buyers who received a product can review it." },
  { icon: HeartHandshake, title: "Fair to sellers", text: "Opening a store is free. Sellers keep control of their prices, products and shipping." },
  { icon: Leaf, title: "Simple for buyers", text: "One cart and one payment with mada, Apple Pay or card, free shipping, and tracking for every parcel." },
];

export default async function AboutPage() {
  const { t } = await getI18n();
  const stats = await Promise.all([catalogApi.products({ limit: 1 }), catalogApi.stores({ limit: 1 })])
    .then(([p, s]) => ({ products: p.pagination.total, stores: s.pagination.total }))
    .catch(() => null);

  return (
    <>
      <PageHero
        eyebrow={t("About us")}
        title={<>{t("A marketplace for")} <span className="text-brand-gradient">{t("independent sellers")}</span></>}
        description={t("We help small Saudi businesses reach shoppers across the Kingdom without building a website, payment system and delivery tracking of their own.")}
      />
      <div className="mx-auto max-w-7xl space-y-20 px-4 py-14 sm:px-6">
        <section className="grid items-center gap-10 lg:grid-cols-2">
          <div className="space-y-4 text-lg leading-relaxed text-foreground/85">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">{t("Our story")}</h2>
            <p>{t("Great products are often made by small businesses that don't have the time or budget to run an online shop. Shoppers, meanwhile, don't want to create an account and pay separately on ten different websites.")}</p>
            <p>{t("So we built one place for both: sellers open a store in minutes and manage their own listings and shipping, and buyers check out once for everything in their cart.")}</p>
          </div>
          {stats && (
            <dl className="grid grid-cols-2 gap-4">
              {[
                { label: t("Products listed"), value: `${stats.products}+` },
                { label: t("Independent stores"), value: String(stats.stores) },
                { label: t("Shipping cost"), value: t("Free") },
                { label: t("Checkout"), value: t("One") },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border bg-card p-6 shadow-elev">
                  <dd className="num text-3xl font-semibold text-brand-gradient">{s.value}</dd>
                  <dt className="mt-1 text-sm text-muted-foreground">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section>
          <SectionHeader eyebrow={t("What we stand for")} title={t("Our values")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="space-y-3 rounded-2xl border bg-card p-6 shadow-elev">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
                <h3 className="font-semibold">{t(title)}</h3>
                <p className="text-sm text-muted-foreground">{t(text)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-3xl bg-brand-gradient p-10 text-primary-foreground sm:p-14">
          <div className="absolute -end-16 -top-16 size-64 rounded-full bg-white/10" aria-hidden />
          <div className="relative max-w-xl space-y-4">
            <h2 className="text-3xl font-semibold tracking-tight">{t("Run a small business?")}</h2>
            <p className="opacity-90">{t("Open a store for free, verify with Nafath, list your products and start selling to customers across the Kingdom.")}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/register?role=SUPPLIER" size="lg" className="bg-card text-foreground hover:bg-card/90">{t("Open your store")}</ButtonLink>
              <ButtonLink href="/products" size="lg" variant="ghost" className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground">{t("Start shopping")}</ButtonLink>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
