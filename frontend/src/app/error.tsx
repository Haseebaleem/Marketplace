"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/I18nProvider";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <EmptyState
        icon={TriangleAlert}
        title={t("Something went wrong")}
        description={t("The page hit an unexpected error. Try again, and if it keeps happening, reload.")}
        action={<Button variant="outline" onClick={reset}>{t("Try again")}</Button>}
      />
    </div>
  );
}
