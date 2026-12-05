"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useI18n } from "@/i18n/I18nProvider";
import { usePublicConfig } from "../hooks/usePublicConfig";
import { NafathFlow, NafathMark } from "./NafathFlow";

/**
 * Shows whether the signed-in user's identity is verified with Nafath and,
 * when it isn't, runs the verification flow in place.
 */
export function IdentityCard({ required = false }: { required?: boolean }) {
  const { t, locale } = useI18n();
  const { user, isLoading } = useCurrentUser();
  const setUser = useAuthStore((s) => s.setUser);
  const qc = useQueryClient();
  const config = usePublicConfig().data;

  if (isLoading || !user) return <Skeleton className="h-48 w-full rounded-xl" />;

  const verified = user.identityVerified;
  return (
    <Card data-tour="identity">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <NafathMark className="size-5" /> {t("Identity verification (Nafath)")}
          {verified ? (
            <Badge tone="success"><BadgeCheck className="size-3" /> {t("Verified")}</Badge>
          ) : required ? (
            <Badge tone="warning"><ShieldAlert className="size-3" /> {t("Required")}</Badge>
          ) : (
            <Badge tone="neutral">{t("Optional")}</Badge>
          )}
        </CardTitle>
        <CardDescription>
          {required
            ? t("Saudi e-commerce rules require every seller to verify their identity before listing products.")
            : t("Verify once and you can sign in with Nafath next time, without a password.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {verified ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">{t("Name")}</dt><dd className="font-medium">{(locale === "ar" ? (user.verifiedName?.ar ?? user.verifiedName?.en) : (user.verifiedName?.en ?? user.verifiedName?.ar)) ?? user.name}</dd></div>
            <div><dt className="text-muted-foreground">{t("National ID / Iqama")}</dt><dd className="num font-medium" dir="ltr">•••••• {user.nationalIdLast4}</dd></div>
          </dl>
        ) : config?.nafathMode === "off" ? (
          <p className="text-sm text-muted-foreground">{t("Nafath verification isn't available right now. Please contact support.")}</p>
        ) : (
          <div className="max-w-md">
            <NafathFlow
              purpose="VERIFY"
              submitLabel={t("Verify with Nafath")}
              onVerified={(u) => {
                setUser(u);
                void qc.invalidateQueries({ queryKey: ["auth", "me"] });
              }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
