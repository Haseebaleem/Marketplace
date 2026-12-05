import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Seller centre"), robots: { index: false } };
}

export default function SupplierLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard role="SUPPLIER">
      <DashboardLayout nav="supplier" title="Seller centre">{children}</DashboardLayout>
    </RoleGuard>
  );
}
