"use client";

import { Heart, LayoutDashboard, LogOut, MessageSquareText, Package, PackageSearch, ShieldCheck, Store, UserRound } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { homeForRole, useSession } from "@/features/auth/hooks/useSession";
import { useT } from "@/i18n/I18nProvider";
import { initials } from "@/utils/format";

const ROLE_LABEL = { ADMIN: "Administrator", SUPPLIER: "Seller", BUYER: "Buyer" } as const;

export function UserMenu() {
  const { user } = useCurrentUser();
  const { signOut } = useSession();
  const t = useT();
  if (!user) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg p-1 pe-2 hover:bg-accent" aria-label={t("Account menu")}>
        <span className="grid size-8 place-items-center rounded-lg bg-brand-gradient text-xs font-semibold text-primary-foreground">
          {initials(user.name, user.email)}
        </span>
        <span className="hidden text-start leading-tight sm:block">
          <span className="block max-w-36 truncate text-[13px] font-medium">{user.name}</span>
          <span className="block text-[11px] text-muted-foreground">{t(ROLE_LABEL[user.role])}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {user.role === "BUYER" ? (
          <>
            <DropdownMenuItem href="/orders"><Package /> {t("My orders")}</DropdownMenuItem>
            <DropdownMenuItem href="/wishlist"><Heart /> {t("Wishlist")}</DropdownMenuItem>
            <DropdownMenuItem href="/reviews"><MessageSquareText /> {t("My reviews")}</DropdownMenuItem>
            <DropdownMenuItem href="/track-order"><PackageSearch /> {t("Track an order")}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem href="/account"><UserRound /> {t("Account & security")}</DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem href={homeForRole(user.role)}><LayoutDashboard /> {user.role === "ADMIN" ? t("Admin console") : t("Seller dashboard")}</DropdownMenuItem>
            <DropdownMenuItem href={user.role === "ADMIN" ? "/admin/settings" : "/supplier/settings"}><ShieldCheck /> {t("Security")}</DropdownMenuItem>
            <DropdownMenuItem href="/"><Store /> {t("View shop")}</DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem danger onClick={signOut}><LogOut className="rtl:-scale-x-100" /> {t("Sign out")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
