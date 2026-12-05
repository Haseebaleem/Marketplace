"use client";

import { Fingerprint, Lock, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { IdentityCard } from "@/features/identity/components/IdentityCard";
import { useI18n } from "@/i18n/I18nProvider";

const POINTS = [
  { icon: ShieldCheck, title: "Why it's required", text: "The Saudi E-Commerce Law requires marketplaces to know who their sellers are. Verified sellers get a badge on their store." },
  { icon: Fingerprint, title: "How it works", text: "Enter your national ID or Iqama number, open the Nafath app on your phone, and tap the number shown here." },
  { icon: Lock, title: "What we keep", text: "Your verified name and the last four digits of your ID. The full number is never stored." },
];

export default function SellerVerificationPage() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t("Identity (Nafath)")} description={t("Verify your identity once to list products and receive orders.")} />
      <IdentityCard required />
      <div className="grid gap-4 sm:grid-cols-3" data-tour="why-verify">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="space-y-2 rounded-xl border bg-card p-4">
            <Icon className="size-5 text-primary" />
            <p className="text-sm font-semibold">{t(title)}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{t(text)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
