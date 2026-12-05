"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { ChangePasswordCard } from "@/features/auth/components/ChangePasswordCard";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { CurrencySwitcher, LanguageSwitcher } from "@/components/layout/LocaleSwitchers";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/i18n/I18nProvider";

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("Account settings")} description={user ? t("Signed in as {email}", { email: user.email }) : undefined} />
      <div className="space-y-6">
        <Card data-tour="prefs">
          <CardHeader>
            <CardTitle>{t("Language and currency")}</CardTitle>
            <CardDescription>{t("Used across the site and in the emails we send you. Payments are always charged in Saudi riyals.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <LanguageSwitcher />
            <CurrencySwitcher />
          </CardContent>
        </Card>
        <ChangePasswordCard />
      </div>
    </div>
  );
}
