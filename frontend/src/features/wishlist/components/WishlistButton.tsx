"use client";

import { usePathname, useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { useToggleWishlist, useWishlistIds } from "../hooks/useWishlist";

/** Heart toggle. Guests are sent to sign in; sellers and admins don't see it. */
export function WishlistButton({ productId, productName, variant = "overlay", className }: {
  productId: string;
  productName: string;
  variant?: "overlay" | "outline";
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const { ids } = useWishlistIds();
  const toggle = useToggleWishlist();
  const t = useT();
  if (user && user.role !== "BUYER") return null;
  const saved = ids.has(productId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? t("Remove {name} from wishlist", { name: productName }) : t("Save {name} to wishlist", { name: productName })}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!user) {
          router.push(`/login?next=${encodeURIComponent(pathname ?? "/")}`);
          return;
        }
        toggle.mutate({ productId, saved });
      }}
      className={cn(
        "grid place-items-center rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        variant === "overlay"
          ? "size-9 bg-card/90 shadow-elev backdrop-blur hover:scale-105"
          : "size-11 shrink-0 rounded-lg border bg-card hover:bg-accent",
        className,
      )}
    >
      <Heart className={cn("size-[18px] transition-colors", saved ? "fill-danger text-danger" : "text-muted-foreground")} />
    </button>
  );
}
