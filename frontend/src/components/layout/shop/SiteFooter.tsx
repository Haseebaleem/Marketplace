import Link from "next/link";
import { Lock, Mail, PackageSearch, RotateCcw, Truck } from "lucide-react";
import type { CategoryNode } from "@marketplace/shared";
import { Logo } from "@/components/common/Logo";
import { FOOTER_LINKS, SITE } from "@/constants/site";
import { getI18n } from "@/i18n/server";

const PROMISES = [
  { icon: Truck, title: "Free shipping", text: "On every order, from every seller" },
  { icon: PackageSearch, title: "Tracked parcels", text: "Follow each seller's shipment" },
  { icon: RotateCcw, title: "{count}-day returns", text: "Under the Saudi E-Commerce Law" },
  { icon: Lock, title: "Secure payment", text: "mada, Visa, Mastercard and Apple Pay" },
];

export async function SiteFooter({ categories }: { categories: CategoryNode[] }) {
  const { t } = await getI18n();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-20 border-t bg-sidebar">
      <div className="border-b">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card text-primary shadow-elev"><Icon className="size-5" /></span>
              <div>
                <p className="text-sm font-semibold">{t(title, { count: SITE.returnDays })}</p>
                <p className="text-xs text-muted-foreground">{t(text)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="col-span-2 space-y-4 md:col-span-4 lg:col-span-1">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">
            {t("A marketplace for independent sellers. Shop many stores, pay once, and track every parcel.")}
          </p>
          <a href={`mailto:${SITE.supportEmail}`} className="inline-flex items-center gap-2 text-sm font-medium hover:text-primary">
            <Mail className="size-4 text-primary" /> {SITE.supportEmail}
          </a>
          <p className="text-xs text-muted-foreground">{t(SITE.supportHours)}</p>
        </div>

        {categories.length > 0 && (
          <FooterColumn title={t("Categories")} links={categories.slice(0, 6).map((c) => ({ href: `/products?category=${c.slug}`, label: t(c.name) }))} />
        )}
        {FOOTER_LINKS.map((col) => <FooterColumn key={col.title} title={t(col.title)} links={col.links.map((l) => ({ ...l, label: t(l.label) }))} />)}
      </div>

      <div className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p>{t("© {year} {name}. All rights reserved.", { year, name: SITE.legalName })}</p>
            {(SITE.crNumber || SITE.vatNumber) && (
              <p className="flex flex-wrap gap-x-4">
                {SITE.crNumber && <span>{t("CR No.")} <span className="num">{SITE.crNumber}</span></span>}
                {SITE.vatNumber && <span>{t("VAT No.")} <span className="num">{SITE.vatNumber}</span></span>}
                {SITE.ecommerceAuthUrl && <a href={SITE.ecommerceAuthUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">{t("E-commerce authentication")}</a>}
              </p>
            )}
            <p>{t("All prices are in Saudi riyals and include 15% VAT.")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-1.5" aria-label={t("Payment methods")}>
              {["mada", "VISA", "Mastercard", "Apple Pay"].map((m) => (
                <span key={m} className="rounded border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-foreground/80">{m}</span>
              ))}
            </span>
            <Link href="/terms" className="hover:text-foreground">{t("Terms")}</Link>
            <Link href="/privacy" className="hover:text-foreground">{t("Privacy")}</Link>
            <Link href="/shipping-returns" className="hover:text-foreground">{t("Returns")}</Link>
            <Link href="/contact" className="hover:text-foreground">{t("Contact")}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: Array<{ href: string; label: string }> }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">{l.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
