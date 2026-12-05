"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ServerCrash } from "lucide-react";
import type { Role } from "@marketplace/shared";
import { EmptyState } from "@/components/common/EmptyState";
import { PageLoader } from "@/components/common/PageLoader";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "../hooks/useCurrentUser";
import { homeForRole } from "../hooks/useSession";
import { useT } from "@/i18n/I18nProvider";

/** Renders children only for a signed-in user with `role`; redirects everyone else. */
export function RoleGuard({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isAuthenticated, connectionError, retry } = useCurrentUser();
  const t = useT();

  useEffect(() => {
    if (isLoading || connectionError) return;
    if (!isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(pathname ?? "/")}`);
      return;
    }
    if (user && user.role !== role) router.replace(homeForRole(user.role));
  }, [isLoading, isAuthenticated, user, role, router, pathname, connectionError]);

  if (connectionError && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={ServerCrash}
          title={t("Can't reach the server right now")}
          description={t("Check your connection, then try again.")}
          action={<Button variant="outline" size="sm" onClick={() => retry()}>{t("Try again")}</Button>}
        />
      </div>
    );
  }
  if (isLoading) return <PageLoader label={t("Checking your session")} />;
  if (!isAuthenticated || (user && user.role !== role)) return null;
  return <>{children}</>;
}
