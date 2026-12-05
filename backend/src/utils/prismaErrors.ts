import { Prisma } from "../generated/prisma/client.js";

interface UniqueMeta {
  target?: string[] | string;
  driverAdapterError?: {
    cause?: { constraint?: { index?: string; fields?: string[] } };
  };
}

/**
 * True when `err` is a unique-constraint violation (P2002) on `field`.
 * Prisma 7's driver adapters report the violated index
 * (e.g. "Product_slug_key") instead of the old `meta.target` field list,
 * so both shapes are checked.
 */
export const isUniqueViolationOn = (err: unknown, field: string): boolean => {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") return false;
  const meta = (err.meta ?? {}) as UniqueMeta;
  const target = meta.target;
  if (Array.isArray(target) ? target.includes(field) : target?.includes(field)) return true;
  const constraint = meta.driverAdapterError?.cause?.constraint;
  return Boolean(constraint?.fields?.includes(field) || constraint?.index?.includes(`_${field}_`));
};
