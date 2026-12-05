import { createElement } from "react";
import { categoryIcon } from "@/constants/site";

/** The icon for a top-level category slug. */
export function CategoryIcon({ slug, className }: { slug: string; className?: string }) {
  return createElement(categoryIcon(slug), { className, "aria-hidden": true });
}
