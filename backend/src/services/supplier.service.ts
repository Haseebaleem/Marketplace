import type { SupplierProfileUpdate } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { NotFoundError } from "../utils/errors.js";

type ProfileRow = {
  id: string; storeName: string; storeSlug: string; description: string | null; logoUrl: string | null;
  iban: string | null; bankName: string | null; accountHolder: string | null;
};
const profileView = (p: ProfileRow) => ({
  id: p.id,
  storeName: p.storeName,
  storeSlug: p.storeSlug,
  description: p.description,
  logoUrl: p.logoUrl,
  iban: p.iban,
  bankName: p.bankName,
  accountHolder: p.accountHolder,
});

export const getProfile = async (userId: string) => {
  const profile = await prisma.supplierProfile.findUnique({
    where: { userId },
  });
  if (!profile) {
    throw new NotFoundError("Supplier profile not found");
  }
  return profileView(profile);
};

export interface ProfileUpdateInput extends SupplierProfileUpdate {
  logoUrl?: string | null;
}

export const updateProfile = async (
  userId: string,
  input: ProfileUpdateInput,
) => {
  const existing = await prisma.supplierProfile.findUnique({
    where: { userId },
  });
  if (!existing) {
    throw new NotFoundError("Supplier profile not found");
  }

  const changed: string[] = [];
  const data: {
    storeName?: string;
    description?: string | null;
    logoUrl?: string | null;
    iban?: string | null;
    bankName?: string | null;
    accountHolder?: string | null;
  } = {};

  if (input.storeName !== undefined && input.storeName !== existing.storeName) {
    data.storeName = input.storeName;
    changed.push("storeName");
  }
  if (input.description !== undefined && input.description !== existing.description) {
    data.description = input.description || null;
    changed.push("description");
  }
  for (const field of ["iban", "bankName", "accountHolder"] as const) {
    const value = input[field];
    if (value !== undefined && (value || null) !== existing[field]) {
      data[field] = value || null;
      changed.push(field);
    }
  }
  if (input.logoUrl !== undefined && input.logoUrl !== existing.logoUrl) {
    data.logoUrl = input.logoUrl;
    changed.push("logoUrl");
  }

  if (changed.length === 0) {
    return {
      profile: profileView(existing),
      changed,
      previousLogoUrl: existing.logoUrl,
    };
  }

  const updated = await prisma.supplierProfile.update({
    where: { userId },
    data,
  });

  return {
    profile: profileView(updated),
    changed,
    previousLogoUrl: existing.logoUrl,
  };
};
