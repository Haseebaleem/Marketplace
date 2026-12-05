"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as Drawer } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import {
  ChevronDown, ChevronRight, Heart, LayoutGrid, Menu, PackageSearch, RotateCcw, ShieldCheck, ShoppingCart, Store, Truck, X,
} from "lucide-react";
import type { CategoryNode } from "@marketplace/shared";
import { Logo } from "@/components/common/Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { Button, ButtonLink } from "@/components/ui/button";
import { categoryIcon } from "@/constants/site";
import { CartDrawer } from "@/features/cart/components/CartDrawer";
import { useCartDrawer } from "@/features/cart/hooks/useCartDrawer";
import { useCart } from "@/features/cart/hooks/useCart";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useWishlistIds } from "@/features/wishlist/hooks/useWishlist";
import { useT } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { CurrencySwitcher, LanguageSwitcher } from "../LocaleSwitchers";
import { UserMenu } from "../topbar/UserMenu";
import { SearchBox } from "./SearchBox";

const QUICK_LINKS = [
  { href: "/products?sort=popular", label: "Best sellers" },
  { href: "/products?sort=newest", label: "New arrivals" },
  { href: "/products?sort=rating", label: "Top rated" },
  { href: "/stores", label: "Stores" },
];

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="num absolute -end-0.5 -top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brand-gradient px-1 text-[10px] font-bold text-primary-foreground">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ShopperIcons() {
  const { cart, isBuyer } = useCart();
  const { user } = useCurrentUser();
  const { count: saved } = useWishlistIds();
  const openCart = useCartDrawer();
  const t = useT();
  // Sellers and admins don't shop.
  if (user && !isBuyer) return null;
  const count = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  return (
    <>
      <ButtonLink href="/wishlist" variant="ghost" size="icon" className="relative" aria-label={t("Wishlist, {count} saved", { count: saved })}>
        <Heart />
        <CountBadge count={saved} />
      </ButtonLink>
      <Button variant="ghost" size="icon" className="relative" onClick={() => openCart(true)} aria-label={t("Cart, {count} items", { count })}>
        <ShoppingCart />
        <CountBadge count={count} />
      </Button>
      <CartDrawer />
    </>
  );
}

function Account() {
  const { user, isLoading } = useCurrentUser();
  const pathname = usePathname();
  const t = useT();
  if (isLoading) return <div className="h-9 w-9 sm:w-24" />;
  if (user) return <UserMenu />;
  return (
    <div className="flex items-center gap-1">
      <ButtonLink href={`/login?next=${encodeURIComponent(pathname ?? "/")}`} variant="ghost" size="sm">{t("Sign in")}</ButtonLink>
      <ButtonLink href="/register" size="sm" variant="brand" className="hidden md:inline-flex">{t("Join free")}</ButtonLink>
    </div>
  );
}

/** "All categories" mega menu: every top-level category with its children. */
function CategoryMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        openOnHover
        delay={80}
        className="flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 data-[popup-open]:bg-primary/90"
      >
        <LayoutGrid className="size-4" /> {t("All categories")} <ChevronDown className="size-3.5 opacity-80" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={8} className="z-50">
          <Popover.Popup className="w-[min(46rem,calc(100vw-2rem))] origin-[var(--transform-origin)] rounded-2xl border bg-popover p-5 shadow-2xl transition-[transform,opacity] data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
              {categories.map((c) => {
                const Icon = categoryIcon(c.slug);
                return (
                  <div key={c.id} className="space-y-2">
                    <Link
                      href={`/products?category=${c.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 text-sm font-semibold hover:text-primary"
                    >
                      <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-3.5" /></span>
                      {t(c.name)}
                    </Link>
                    {c.children.length > 0 && (
                      <ul className="space-y-1 ps-9">
                        {c.children.map((ch) => (
                          <li key={ch.id}>
                            <Link href={`/products?category=${ch.slug}`} onClick={() => setOpen(false)} className="text-sm text-muted-foreground hover:text-foreground">
                              {t(ch.name)}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex items-center justify-between border-t pt-4 text-sm">
              <span className="text-muted-foreground">{t("Can't find it? Try the search bar.")}</span>
              <Link href="/products" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                {t("Browse everything")} <ChevronRight className="rtl:-scale-x-100 size-4" />
              </Link>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Phone menu: categories, shop links and help, in a left drawer. */
function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { user } = useCurrentUser();
  const t = useT();
  const link = "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-accent";
  return (
    <Drawer.Root open={open} onOpenChange={setOpen}>
      <Drawer.Trigger className="grid size-9 place-items-center rounded-lg hover:bg-accent lg:hidden" aria-label={t("Open menu")}>
        <Menu className="size-5" />
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Drawer.Popup className="fixed inset-y-0 start-0 z-50 flex w-[86vw] max-w-sm flex-col bg-background shadow-2xl transition-transform data-[ending-style]:-translate-x-full data-[starting-style]:-translate-x-full rtl:data-[ending-style]:translate-x-full rtl:data-[starting-style]:translate-x-full">
          <Drawer.Title className="sr-only">{t("Menu")}</Drawer.Title>
          <div className="flex h-14 items-center justify-between border-b px-4">
            <Logo />
            <Drawer.Close className="grid size-9 place-items-center rounded-lg hover:bg-accent" aria-label={t("Close menu")}><X className="size-5" /></Drawer.Close>
          </div>
          <nav className="flex-1 space-y-6 overflow-y-auto p-3" aria-label={t("Menu")}>
            <div>
              <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("Categories")}</p>
              {categories.map((c) => {
                const Icon = categoryIcon(c.slug);
                return (
                  <Link key={c.id} href={`/products?category=${c.slug}`} onClick={close} className={link}>
                    <Icon className="size-4 text-primary" /> {t(c.name)}
                  </Link>
                );
              })}
            </div>
            <div>
              <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("Shop")}</p>
              {QUICK_LINKS.map((l) => <Link key={l.href} href={l.href} onClick={close} className={link}>{t(l.label)}</Link>)}
              {(!user || user.role === "BUYER") && (
                <>
                  <Link href="/wishlist" onClick={close} className={link}>{t("Wishlist")}</Link>
                  <Link href="/orders" onClick={close} className={link}>{t("My orders")}</Link>
                </>
              )}
            </div>
            <div>
              <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("Help")}</p>
              <Link href="/track-order" onClick={close} className={link}>{t("Track your order")}</Link>
              <Link href="/shipping-returns" onClick={close} className={link}>{t("Shipping & returns")}</Link>
              <Link href="/faq" onClick={close} className={link}>{t("FAQ")}</Link>
              <Link href="/contact" onClick={close} className={link}>{t("Contact us")}</Link>
            </div>
          </nav>
          <div className="flex items-center justify-between gap-2 border-t p-4">
            <div className="flex items-center gap-1"><LanguageSwitcher /><CurrencySwitcher /></div>
            <ThemeToggle />
          </div>
        </Drawer.Popup>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export function SiteHeader({ categories }: { categories: CategoryNode[] }) {
  const pathname = usePathname();
  const t = useT();
  return (
    <header className="sticky top-0 z-40">
      <div className="hidden bg-sidebar text-xs text-muted-foreground md:block">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-6">
          <ul className="flex items-center gap-5">
            <li className="flex items-center gap-1.5"><Truck className="size-3.5 text-primary" /> {t("Free shipping on every order")}</li>
            <li className="flex items-center gap-1.5"><RotateCcw className="size-3.5 text-primary" /> {t("Easy returns")}</li>
            <li className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-primary" /> {t("Secure checkout")}</li>
          </ul>
          <div className="flex items-center gap-4">
            <Link href="/track-order" className="flex items-center gap-1 hover:text-foreground"><PackageSearch className="size-3.5" /> {t("Track order")}</Link>
            <Link href="/contact" className="hover:text-foreground">{t("Help")}</Link>
            <Link href="/register?role=SUPPLIER" className="flex items-center gap-1 hover:text-foreground"><Store className="size-3.5" /> {t("Sell with us")}</Link>
            <span className="flex items-center"><LanguageSwitcher className="h-7" /><CurrencySwitcher className="h-7" /></span>
          </div>
        </div>
      </div>

      <div className="glass border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <MobileMenu categories={categories} />
          <Logo />
          <div className="mx-auto hidden w-full max-w-xl md:block">
            <SearchBox />
          </div>
          <div className="ms-auto flex items-center gap-0.5 sm:gap-1 md:ms-0">
            <span className="hidden lg:inline-flex"><ThemeToggle /></span>
            <ShopperIcons />
            <Account />
          </div>
        </div>
        <div className="px-4 pb-3 md:hidden">
          <SearchBox />
        </div>
        <nav className="mx-auto hidden h-12 max-w-7xl items-center gap-1 px-6 lg:flex" aria-label={t("Categories")}>
          <CategoryMenu categories={categories} />
          <div className="ms-2 hidden min-w-0 items-center gap-1 overflow-hidden xl:flex">
            {categories.slice(0, 4).map((c) => (
              <Link
                key={c.id}
                href={`/products?category=${c.slug}`}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {t(c.name)}
              </Link>
            ))}
          </div>
          <div className="ms-auto flex items-center gap-1">
            {QUICK_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent",
                  pathname === l.href ? "text-primary" : "text-foreground/80",
                )}
              >
                {t(l.label)}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
