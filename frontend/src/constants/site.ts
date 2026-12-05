import type { LucideIcon } from "lucide-react";
import { BookOpen, Dumbbell, Laptop, Shirt, Sofa, Sparkles, Tag } from "lucide-react";

/**
 * Business details shown on the storefront, legal pages and emails.
 * Set the NEXT_PUBLIC_* values for your deployment; the defaults are placeholders.
 */
export const SITE = {
  name: "Marketplace",
  tagline: "Independent sellers. One checkout.",
  legalName: process.env.NEXT_PUBLIC_COMPANY_NAME || "Marketplace",
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@marketplace.example",
  supportHours: "Sunday to Thursday, 9:00 to 18:00 (Riyadh time)",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "",
  /** Commercial Registration number (السجل التجاري), shown in the footer as KSA law requires. */
  crNumber: process.env.NEXT_PUBLIC_CR_NUMBER || "",
  /** VAT registration number (الرقم الضريبي) from ZATCA. */
  vatNumber: process.env.NEXT_PUBLIC_VAT_NUMBER || "",
  /** Saudi Business Center e-commerce authentication link (Maroof successor), if you have one. */
  ecommerceAuthUrl: process.env.NEXT_PUBLIC_ECOMMERCE_AUTH_URL || "",
  /**
   * Days a buyer has to cancel/return after receiving an item. The KSA
   * E-Commerce Law sets 7 days as the minimum for most goods.
   */
  returnDays: 7,
  /** ISO date the legal pages were last revised; formatted per locale. */
  legalUpdated: "2026-12-04",
} as const;

export const FOOTER_LINKS: Array<{ title: string; links: Array<{ href: string; label: string }> }> = [
  {
    title: "Shop",
    links: [
      { href: "/products", label: "All products" },
      { href: "/products?sort=popular", label: "Best sellers" },
      { href: "/products?sort=rating", label: "Top rated" },
      { href: "/products?sort=newest", label: "New arrivals" },
      { href: "/stores", label: "Stores" },
    ],
  },
  {
    title: "Customer care",
    links: [
      { href: "/track-order", label: "Track your order" },
      { href: "/shipping-returns", label: "Shipping & returns" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact us" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/register?role=SUPPLIER", label: "Sell on Marketplace" },
      { href: "/terms", label: "Terms & conditions" },
      { href: "/privacy", label: "Privacy policy" },
    ],
  },
];

/** Icons for top-level categories; anything else gets a tag. */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  electronics: Laptop,
  clothing: Shirt,
  "home-kitchen": Sofa,
  books: BookOpen,
  "sports-outdoors": Dumbbell,
  "beauty-personal-care": Sparkles,
};
export const categoryIcon = (slug: string): LucideIcon => CATEGORY_ICONS[slug] ?? Tag;
