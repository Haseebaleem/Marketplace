import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Prisma, User } from "../generated/prisma/client.js";
import type { ChangePasswordInput, Locale, LoginInput, PreferencesInput, RegisterInput, ResetPasswordInput } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { signToken } from "../utils/jwt.js";
import { uniqueSlug } from "../utils/slug.js";
import {
  ConflictError,
  SuspendedAccountError,
  UnauthorizedError,
  ValidationError,
} from "../utils/errors.js";

export const toAuthUser = (u: User) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  emailVerified: u.emailVerified,
  suspended: u.suspended,
  createdAt: u.createdAt.toISOString(),
  locale: u.locale,
  identityVerified: u.identityVerifiedAt !== null,
  nationalIdLast4: u.nationalIdLast4,
  verifiedName: u.identityVerifiedAt ? { ar: u.verifiedNameAr, en: u.verifiedNameEn } : null,
});

/** A real hash at the configured cost, computed once, for unknown-email logins. */
let dummyHashPromise: Promise<string> | null = null;
const dummyHash = () => (dummyHashPromise ??= bcrypt.hash(randomBytes(16).toString("hex"), env.BCRYPT_ROUNDS));

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export interface AuthResult {
  token: string;
  user: ReturnType<typeof toAuthUser>;
}

export const register = async (input: RegisterInput): Promise<AuthResult> => {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);

  const created = await prisma.$transaction(async (tx) => {
    const userData: Prisma.UserCreateInput = {
      email: input.email,
      password: passwordHash,
      name: input.name,
      role: input.role,
      locale: input.locale ?? "ar",
    };

    if (input.role === "SUPPLIER") {
      const slug = await uniqueSlug(input.storeName, async (candidate) => {
        const found = await tx.supplierProfile.findUnique({
          where: { storeSlug: candidate },
          select: { id: true },
        });
        return Boolean(found);
      });
      userData.supplierProfile = {
        create: { storeName: input.storeName, storeSlug: slug },
      };
    } else {
      userData.buyerProfile = { create: {} };
    }

    return tx.user.create({ data: userData });
  });

  const token = signToken({ sub: created.id, role: created.role, ver: created.tokenVersion });
  return { token, user: toAuthUser(created) };
};

export const login = async (input: LoginInput): Promise<AuthResult> => {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    // Same bcrypt work as a real check, so response time doesn't reveal
    // whether the email is registered.
    await bcrypt.compare(input.password, await dummyHash());
    throw new UnauthorizedError("Invalid email or password");
  }

  const valid = await bcrypt.compare(input.password, user.password);
  if (!valid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (user.suspended) {
    throw new SuspendedAccountError();
  }

  const token = signToken({ sub: user.id, role: user.role, ver: user.tokenVersion });
  return { token, user: toAuthUser(user) };
};

export const updatePreferences = async (userId: string, input: PreferencesInput) => {
  const user = await prisma.user.update({ where: { id: userId }, data: { locale: input.locale } });
  return toAuthUser(user);
};

export const getCurrentUser = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      supplierProfile: true,
      buyerProfile: true,
    },
  });
  if (!user) {
    throw new UnauthorizedError("Account no longer exists");
  }
  return {
    ...toAuthUser(user),
    supplierProfile: user.supplierProfile
      ? {
          storeName: user.supplierProfile.storeName,
          storeSlug: user.supplierProfile.storeSlug,
          description: user.supplierProfile.description,
          logoUrl: user.supplierProfile.logoUrl,
        }
      : null,
    buyerProfile: user.buyerProfile
      ? {
          phone: user.buyerProfile.phone,
          defaultAddress: user.buyerProfile.defaultAddress,
        }
      : null,
  };
};

/**
 * Changes the password and bumps tokenVersion, which signs out every other
 * session. Returns a fresh token so the current session continues.
 */
export const changePassword = async (userId: string, input: ChangePasswordInput): Promise<AuthResult> => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new UnauthorizedError("Account no longer exists");
  if (!(await bcrypt.compare(input.currentPassword, user.password))) {
    throw new ValidationError("Current password is incorrect", [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { password: await bcrypt.hash(input.newPassword, env.BCRYPT_ROUNDS), tokenVersion: { increment: 1 } },
  });
  const token = signToken({ sub: updated.id, role: updated.role, ver: updated.tokenVersion });
  return { token, user: toAuthUser(updated) };
};

/**
 * Creates a single-use reset token for an active account. Returns null (and
 * the caller still answers 200) for unknown or suspended emails, so the
 * endpoint can't be used to find out who has an account.
 */
export const createPasswordReset = async (
  email: string,
): Promise<{ user: { id: string; name: string; email: string; locale: Locale }; token: string } | null> => {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, suspended: true, locale: true } });
  if (!user || user.suspended) {
    await dummyHash(); // similar work either way
    return null;
  }
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60_000);
  await prisma.$transaction([
    // Only the newest link works.
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt } }),
  ]);
  return { user: { id: user.id, name: user.name, email: user.email, locale: user.locale }, token };
};

/** Consumes a reset token, sets the new password and signs out every session. */
export const resetPassword = async (input: ResetPasswordInput) => {
  const invalid = () =>
    new ValidationError("This reset link is invalid or has expired. Request a new one.", [
      { field: "token", message: "Invalid or expired reset link" },
    ]);
  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    // Mark used atomically: two concurrent requests can't both succeed.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { tokenHash: sha256(input.token), usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw invalid();
    const record = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash: sha256(input.token) } });
    const user = await tx.user.findUnique({ where: { id: record.userId } });
    if (!user || user.suspended) throw invalid();

    await tx.user.update({
      where: { id: user.id },
      data: { password: passwordHash, tokenVersion: { increment: 1 } },
    });
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id, id: { not: record.id } } });
    return { id: user.id, name: user.name, email: user.email, locale: user.locale };
  });
};
