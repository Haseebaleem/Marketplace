import { ServerCrash } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { EmptyState } from "./EmptyState";

export async function BackendDown() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <EmptyState
        icon={ServerCrash}
        title={t("We can't reach the shop right now")}
        description={
          <>
            {t("The API server didn't respond. If you're running this locally, start it with")}{" "}
            <code className="rounded bg-muted px-1 font-mono text-xs">npm run dev</code> {t("and refresh.")}
          </>
        }
      />
    </div>
  );
}
