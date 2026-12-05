import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ButtonLink } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { ShopLayout } from "@/layouts/ShopLayout";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <ShopLayout>
      <div className="mx-auto max-w-xl px-4 py-20">
        <EmptyState
          icon={SearchX}
          title={t("Not found")}
          description={t("That page doesn't exist, or the product is no longer available.")}
          action={<ButtonLink href="/products">{t("Browse products")}</ButtonLink>}
        />
      </div>
    </ShopLayout>
  );
}
