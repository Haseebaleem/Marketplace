import { PackageCheck, ShieldCheck, Store, Truck } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { getI18n } from "@/i18n/server";

const POINTS = [
  { icon: Store, title: "Many stores, one cart", text: "Shop independent sellers and pay once." },
  { icon: ShieldCheck, title: "Verified with Nafath", text: "Every seller confirms their identity through Nafath." },
  { icon: Truck, title: "Every seller ships their own items", text: "Follow each shipment with its tracking number." },
  { icon: PackageCheck, title: "Pay with mada or Apple Pay", text: "Secure payments in Saudi riyals." },
];

/** Left half of the auth screens: brand + what the marketplace does. */
export async function AuthShowcase() {
  const { t } = await getI18n();
  return (
    <aside className="relative hidden overflow-hidden border-e bg-sidebar lg:flex lg:flex-col">
      <div className="absolute inset-0 bg-grid opacity-70" aria-hidden />
      <div className="absolute -start-24 top-1/3 size-96 rounded-full bg-brand-gradient opacity-20 blur-3xl" aria-hidden />
      <div className="relative flex flex-1 flex-col justify-between p-10">
        <Logo />
        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight">
              {t("Independent sellers.")} <span className="text-brand-gradient">{t("One checkout.")}</span>
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("A Saudi multi-vendor marketplace: verified sellers, secure local payments, and tracking for every parcel.")}
            </p>
          </div>
          <ul className="space-y-4">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card shadow-elev">
                  <Icon className="size-4 text-primary" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-medium">{t(title)}</span>
                  <span className="block text-xs text-muted-foreground">{t(text)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} {t("Marketplace")}</p>
      </div>
    </aside>
  );
}
