import type { Metadata } from "next";
import Link from "next/link";
import { Clock, HelpCircle, Mail, PackageSearch, RotateCcw } from "lucide-react";
import { PageHero } from "@/components/common/ContentPage";
import { Card } from "@/components/ui/card";
import { SITE } from "@/constants/site";
import { ContactForm } from "@/features/support/components/ContactForm";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Contact us"), description: t("Get help with an order, a return or selling on Marketplace.") };
}

const SHORTCUTS = [
  { href: "/track-order", icon: PackageSearch, title: "Track an order", text: "See status and tracking numbers" },
  { href: "/shipping-returns", icon: RotateCcw, title: "Returns", text: "{count}-day return policy" },
  { href: "/faq", icon: HelpCircle, title: "FAQ", text: "Quick answers to common questions" },
];

export default async function ContactPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHero eyebrow={t("Contact")} title={t("How can we help?")} description={t("Most questions are answered in our help pages. If not, send us a message and a real person will reply.")} />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-10 grid gap-4 sm:grid-cols-3">
          {SHORTCUTS.map(({ href, icon: Icon, title, text }) => (
            <Link key={href} href={href} className="flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-elev transition-all hover:-translate-y-0.5 hover:border-primary/40">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
              <span><span className="block font-semibold">{t(title)}</span><span className="text-sm text-muted-foreground">{t(text, { count: SITE.returnDays })}</span></span>
            </Link>
          ))}
        </div>
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <Card className="p-6 sm:p-8">
            <h2 className="mb-1 text-xl font-semibold">{t("Send us a message")}</h2>
            <p className="mb-6 text-sm text-muted-foreground">{t("We reply by email, usually within one working day.")}</p>
            <ContactForm />
          </Card>
          <div className="space-y-4">
            <Card className="space-y-4 p-6">
              <h2 className="font-semibold">{t("Other ways to reach us")}</h2>
              <a href={`mailto:${SITE.supportEmail}`} className="flex items-start gap-3 text-sm hover:text-primary">
                <Mail className="mt-0.5 size-4 text-primary" />
                <span><span className="block font-medium">{t("Email")}</span><bdi>{SITE.supportEmail}</bdi></span>
              </a>
              <div className="flex items-start gap-3 text-sm">
                <Clock className="mt-0.5 size-4 text-primary" />
                <span><span className="block font-medium">{t("Support hours")}</span><span className="text-muted-foreground">{t(SITE.supportHours)}</span></span>
              </div>
              {SITE.address && <p className="border-t pt-4 text-sm text-muted-foreground">{SITE.address}</p>}
            </Card>
            <Card className="space-y-2 p-6 text-sm">
              <h2 className="font-semibold">{t("Questions about a product?")}</h2>
              <p className="text-muted-foreground">{t("Products are sold and shipped by independent sellers. For details like sizing, check the product page and its reviews first.")}</p>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
