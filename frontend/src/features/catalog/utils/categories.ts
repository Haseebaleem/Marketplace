import type { CategoryNode } from "@marketplace/shared";

/** Depth-first flat list with indentation, for selects. */
export const flattenCategories = <K extends "id" | "slug">(
  nodes: CategoryNode[],
  key: K,
  /** Display name, e.g. the translated one. */
  name: (raw: string) => string = (raw) => raw,
  depth = 0,
): Array<{ value: string; label: string }> =>
  nodes.flatMap((n) => [
    { value: n[key], label: `${" ".repeat(depth)}${name(n.name)}` },
    ...flattenCategories(n.children, key, name, depth + 1),
  ]);

export const findCategoryName = (nodes: CategoryNode[], slug: string | undefined): string | undefined => {
  for (const n of nodes) {
    if (n.slug === slug) return n.name;
    const found = findCategoryName(n.children, slug);
    if (found) return found;
  }
  return undefined;
};

/** Search params come in as string | string[]; take the first. */
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The category with this slug and its ancestors (root first), or null. */
export const findCategoryPath = (nodes: CategoryNode[], slug: string | undefined, trail: CategoryNode[] = []): CategoryNode[] | null => {
  if (!slug) return null;
  for (const n of nodes) {
    if (n.slug === slug) return [...trail, n];
    const found = findCategoryPath(n.children, slug, [...trail, n]);
    if (found) return found;
  }
  return null;
};
