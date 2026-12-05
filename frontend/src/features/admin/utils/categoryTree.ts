import type { AdminCategoryRow } from "@marketplace/shared";

export type CategoryTreeRow = AdminCategoryRow & { depth: number };

/** Flat rows in tree order (parents before children, siblings A→Z) with their depth. */
export function toCategoryTree(rows: AdminCategoryRow[]): CategoryTreeRow[] {
  const byParent = new Map<string | null, AdminCategoryRow[]>();
  for (const r of rows) byParent.set(r.parentId, [...(byParent.get(r.parentId) ?? []), r]);
  const out: CategoryTreeRow[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const r of [...(byParent.get(parent) ?? [])].sort((a, b) => a.name.localeCompare(b.name))) {
      out.push({ ...r, depth });
      walk(r.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** Ids of `id` and everything below it: a category can't move under itself. */
export function descendantsOf(rows: CategoryTreeRow[], id: string): Set<string> {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const r of rows) {
      if (r.parentId && out.has(r.parentId) && !out.has(r.id)) {
        out.add(r.id);
        grew = true;
      }
    }
  }
  return out;
}
