import type { CategoryNode, CategoryRef } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

const loadAll = (): Promise<CategoryRow[]> =>
  prisma.category.findMany({
    select: { id: true, name: true, slug: true, parentId: true },
  });

export const buildTree = (rows: CategoryRow[]): CategoryNode[] => {
  const nodes = new Map<string, CategoryNode>();
  for (const row of rows) {
    nodes.set(row.id, { ...row, children: [] });
  }
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const sortRec = (arr: CategoryNode[]) => {
    arr.sort((a, b) => a.name.localeCompare(b.name));
    arr.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
};

export const getCategoryTree = async (): Promise<CategoryNode[]> =>
  buildTree(await loadAll());

/**
 * Returns the ids of the category with this slug and every descendant, so
 * browsing "Electronics" includes products filed under "Phones". Returns
 * null when the slug does not exist.
 */
export const descendantIdsBySlug = async (
  slug: string,
): Promise<string[] | null> => {
  const rows = await loadAll();
  const root = rows.find((r) => r.slug === slug);
  if (!root) return null;
  const childrenOf = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.parentId) continue;
    const list = childrenOf.get(r.parentId) ?? [];
    list.push(r.id);
    childrenOf.set(r.parentId, list);
  }
  const result: string[] = [];
  const queue = [root.id];
  const seen = new Set<string>();
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (seen.has(id)) continue; // defensive against corrupted cycles
    seen.add(id);
    result.push(id);
    queue.push(...(childrenOf.get(id) ?? []));
  }
  return result;
};

/** Root → leaf breadcrumb for a category id. */
export const categoryPath = async (categoryId: string): Promise<CategoryRef[]> => {
  const rows = await loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const path: CategoryRef[] = [];
  let current = byId.get(categoryId);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift({ id: current.id, name: current.name, slug: current.slug });
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
};
