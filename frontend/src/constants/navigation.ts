import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  BadgeCheck,
  FolderTree,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  Package,
  PackagePlus,
  ReceiptText,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const SUPPLIER_NAV: NavSection[] = [
  {
    title: "Overview",
    items: [{ href: "/supplier", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/supplier/products", label: "Products", icon: Package },
      { href: "/supplier/products/new", label: "New product", icon: PackagePlus },
    ],
  },
  {
    title: "Sales",
    items: [
      { href: "/supplier/orders", label: "Orders", icon: ShoppingBag },
      { href: "/supplier/payouts", label: "Payouts", icon: Banknote },
      { href: "/supplier/store", label: "Store profile", icon: Store },
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/supplier/verification", label: "Identity (Nafath)", icon: BadgeCheck },
      { href: "/supplier/settings", label: "Security", icon: ShieldCheck },
    ],
  },
];

export const ADMIN_NAV: NavSection[] = [
  {
    title: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Marketplace",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText },
    ],
  },
  {
    title: "Finance",
    items: [
      { href: "/admin/payouts", label: "Seller payouts", icon: Banknote },
      { href: "/admin/invoices", label: "E-invoices (ZATCA)", icon: ReceiptText },
    ],
  },
  {
    title: "People & security",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/messages", label: "Messages", icon: Inbox },
      { href: "/admin/audit-logs", label: "Audit log", icon: ScrollText },
      { href: "/admin/settings", label: "Account security", icon: ShieldCheck },
    ],
  },
];

/** Nav per dashboard area, looked up by key so server layouts never pass components to client ones. */
export const NAVIGATION = { supplier: SUPPLIER_NAV, admin: ADMIN_NAV } as const;
export type NavArea = keyof typeof NAVIGATION;

/**
 * The href of the most specific item that contains `pathname`, so
 * /supplier/products/new highlights "New product" and not also "Products",
 * and /supplier/orders/123 highlights "Orders" and not "Dashboard".
 */
export const activeHref = (sections: NavSection[], pathname: string | null): string | null => {
  if (!pathname) return null;
  let best: string | null = null;
  for (const item of sections.flatMap((s) => s.items)) {
    const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (matches && (!best || item.href.length > best.length)) best = item.href;
  }
  return best;
};
