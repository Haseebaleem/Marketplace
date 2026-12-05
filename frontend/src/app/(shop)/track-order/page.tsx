import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHero } from "@/components/common/ContentPage";
import { TrackOrderForm } from "@/features/support/components/TrackOrderForm";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Track your order"), description: t("Check the status and shipments of your order.") };
}

export default async function TrackOrderPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHero eyebrow={t("Track order")} title={t("Where's my order?")} description={t("Enter your order number and the email you ordered with to see its status and every seller's shipment.")} />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <Suspense>
          <TrackOrderForm />
        </Suspense>
        <p className="text-center text-sm text-muted-foreground">
          {t("Something wrong with a delivery?")} <Link href="/contact" className="font-medium text-primary hover:underline">{t("Contact us")}</Link>
        </p>
      </div>
    </>
  );
}
