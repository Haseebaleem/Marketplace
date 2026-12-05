import { Prisma } from "../generated/prisma/client.js";
import type {
  Address,
  BuyerProfileUpdate,
  BuyerProfileView,
} from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { NotFoundError } from "../utils/errors.js";

export const getBuyerProfile = async (userId: string): Promise<BuyerProfileView> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { buyerProfile: true },
  });
  if (!user) throw new NotFoundError("Account not found");
  return {
    name: user.name,
    email: user.email,
    phone: user.buyerProfile?.phone ?? null,
    defaultAddress: (user.buyerProfile?.defaultAddress as Address | null) ?? null,
  };
};

export const updateBuyerProfile = async (
  userId: string,
  input: BuyerProfileUpdate,
): Promise<{ profile: BuyerProfileView; changed: string[] }> => {
  const changed: string[] = [];
  await prisma.$transaction(async (tx) => {
    if (input.name !== undefined) {
      await tx.user.update({ where: { id: userId }, data: { name: input.name } });
      changed.push("name");
    }
    const profileData: Prisma.BuyerProfileUncheckedUpdateInput = {};
    if (input.phone !== undefined) {
      profileData.phone = input.phone;
      changed.push("phone");
    }
    if (input.defaultAddress !== undefined) {
      profileData.defaultAddress =
        input.defaultAddress === null
          ? Prisma.DbNull
          : (input.defaultAddress as unknown as Prisma.InputJsonValue);
      changed.push("defaultAddress");
    }
    if (Object.keys(profileData).length > 0) {
      await tx.buyerProfile.upsert({
        where: { userId },
        create: {
          userId,
          phone: input.phone ?? null,
          ...(input.defaultAddress
            ? { defaultAddress: input.defaultAddress as unknown as Prisma.InputJsonValue }
            : {}),
        },
        update: profileData,
      });
    }
  });
  return { profile: await getBuyerProfile(userId), changed };
};
