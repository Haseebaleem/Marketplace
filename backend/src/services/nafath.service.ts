import { createHmac, randomInt, randomUUID } from "node:crypto";
import type { NafathRequest } from "../generated/prisma/client.js";
import type { NafathRequestView, NafathStartInput, NafathStatus } from "@marketplace/shared";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  SuspendedAccountError,
  UnauthorizedError,
} from "../utils/errors.js";
import { signToken } from "../utils/jwt.js";
import { createAuditLog } from "./audit.service.js";
import { toAuthUser, type AuthResult } from "./auth.service.js";

/**
 * Nafath is the national single sign-on run by NIC and operated by Elm. The
 * user types their National ID or Iqama number here, Nafath sends a push to
 * their Nafath app, and they approve it by picking the two-digit number this
 * page shows.
 *
 * Modes (NAFATH_MODE):
 *  - sandbox: no outside calls. The page shows a simulated Nafath app so the
 *    whole flow can be tried. Refused in production (see config/env.ts).
 *  - elm: the real API, after the business has been onboarded by Elm.
 *  - off: Nafath is disabled and sellers are not asked to verify.
 *
 * ID numbers are never stored: only an HMAC of the number (to recognise the
 * same person again and stop one ID backing two accounts) and its last four
 * digits (so the user can see which ID they used).
 */

interface PersonInfo {
  nameAr: string | null;
  nameEn: string | null;
}

interface ProviderStatus {
  status: NafathStatus;
  person?: PersonInfo;
}

interface NafathProvider {
  start(nationalId: string): Promise<{ transId: string; random: string }>;
  status(request: Pick<NafathRequest, "transId" | "random">, nationalId?: string): Promise<ProviderStatus>;
}

const sandboxProvider: NafathProvider = {
  start: async () => ({ transId: `sandbox_${randomUUID()}`, random: String(randomInt(10, 100)) }),
  // Sandbox decisions are written straight to the row, so the row is the status.
  status: async () => ({ status: "WAITING" }),
};

/**
 * Elm Nafath MFA API.
 *
 * NOT VERIFIED: Elm's developer documentation is only available to onboarded
 * businesses, and it could not be checked while building this. The paths,
 * headers and fields below follow the commonly described shape of the API
 * and must be checked against the documentation Elm sends with your
 * credentials before going live. The rest of the app only depends on the
 * NafathProvider interface, so changes stay inside this object.
 */
const elmProvider: NafathProvider = {
  async start(nationalId) {
    const res = await elmFetch(
      `/api/v1/mfa/request?local=ar&requestId=${randomUUID()}`,
      { nationalId, service: env.NAFATH_SERVICE },
    );
    const body = (await res.json()) as { transId?: string; random?: string | number };
    if (!body.transId || body.random === undefined) {
      throw new AppError("Nafath did not accept the request", "INTERNAL_ERROR", 502);
    }
    return { transId: body.transId, random: String(body.random).padStart(2, "0") };
  },
  async status(request, nationalId) {
    const res = await elmFetch("/api/v1/mfa/request/status", {
      nationalId,
      transId: request.transId,
      random: request.random,
    });
    const body = (await res.json()) as {
      status?: string;
      person?: { arFullName?: string; enFullName?: string; firstNameAr?: string; firstNameEn?: string };
    };
    const status = (body.status ?? "WAITING").toUpperCase();
    const known: NafathStatus[] = ["WAITING", "COMPLETED", "REJECTED", "EXPIRED"];
    return {
      status: known.includes(status as NafathStatus) ? (status as NafathStatus) : "WAITING",
      person: body.person
        ? {
            nameAr: body.person.arFullName ?? body.person.firstNameAr ?? null,
            nameEn: body.person.enFullName ?? body.person.firstNameEn ?? null,
          }
        : undefined,
    };
  },
};

const elmFetch = async (path: string, body: unknown) => {
  let res: Response;
  try {
    res = await fetch(`${env.NAFATH_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "APP-ID": env.NAFATH_APP_ID ?? "",
        "APP-KEY": env.NAFATH_APP_KEY ?? "",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    logger.error("Nafath request failed", { path, err: err instanceof Error ? err.message : err });
    throw new AppError("Nafath is not responding. Please try again.", "INTERNAL_ERROR", 502);
  }
  if (!res.ok) {
    logger.error("Nafath returned an error", { path, status: res.status });
    throw new AppError("Nafath could not process the request. Check the ID number and try again.", "VALIDATION_ERROR", 400);
  }
  return res;
};

const provider = (): NafathProvider => (env.NAFATH_MODE === "elm" ? elmProvider : sandboxProvider);

export const nafathEnabled = () => env.NAFATH_MODE !== "off";

const assertEnabled = () => {
  if (!nafathEnabled()) throw new NotFoundError("Nafath sign-in is not enabled");
};

export const hashNationalId = (nationalId: string) => {
  const key = env.IDENTITY_HASH_KEY;
  if (!key) throw new AppError("Identity verification is not configured", "INTERNAL_ERROR", 500);
  return createHmac("sha256", key).update(nationalId).digest("hex");
};

/**
 * Elm needs the ID again on status checks. It is kept in memory only, for
 * the few minutes a request lives, and never written to the database.
 */
const pendingIds = new Map<string, { nationalId: string; expiresAt: number }>();
const rememberId = (requestId: string, nationalId: string, expiresAt: Date) => {
  for (const [k, v] of pendingIds) if (v.expiresAt < Date.now()) pendingIds.delete(k);
  pendingIds.set(requestId, { nationalId, expiresAt: expiresAt.getTime() });
};

const toView = (r: NafathRequest): NafathRequestView => ({
  id: r.id,
  purpose: r.purpose,
  status: r.status,
  random: r.random,
  nationalIdLast4: r.nationalIdLast4,
  expiresAt: r.expiresAt.toISOString(),
  sandbox: env.NAFATH_MODE === "sandbox",
});

export interface NafathActor {
  id: string;
}

export const startRequest = async (
  input: NafathStartInput,
  actor: NafathActor | null,
  ipAddress: string | null,
): Promise<NafathRequestView> => {
  assertEnabled();
  const nationalIdHash = hashNationalId(input.nationalId);

  if (input.purpose === "VERIFY") {
    if (!actor) throw new UnauthorizedError();
    const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { identityVerifiedAt: true } });
    if (!user) throw new UnauthorizedError("Account no longer exists");
    if (user.identityVerifiedAt) throw new ConflictError("Your identity is already verified");
    const owner = await prisma.user.findUnique({ where: { nationalIdHash }, select: { id: true } });
    if (owner && owner.id !== actor.id) {
      throw new ConflictError("This ID is already linked to another account");
    }
  }

  // Each request pushes a notification to the person's phone: don't let one
  // ID be spammed. (Logins don't reveal whether the ID has an account until
  // the person approves in their own Nafath app.)
  const recent = await prisma.nafathRequest.count({
    where: { nationalIdHash, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } },
  });
  if (recent >= 5) {
    throw new AppError("Too many Nafath requests for this ID. Please wait a few minutes.", "RATE_LIMIT_EXCEEDED", 429);
  }

  const { transId, random } = await provider().start(input.nationalId);
  const expiresAt = new Date(Date.now() + env.NAFATH_REQUEST_TTL_SECONDS * 1000);
  const request = await prisma.nafathRequest.create({
    data: {
      purpose: input.purpose,
      userId: input.purpose === "VERIFY" ? actor!.id : null,
      nationalIdHash,
      nationalIdLast4: input.nationalId.slice(-4),
      transId,
      random,
      expiresAt,
    },
  });
  if (env.NAFATH_MODE === "elm") rememberId(request.id, input.nationalId, expiresAt);

  await createAuditLog({
    userId: actor?.id ?? null,
    action: "NAFATH_REQUESTED",
    entityType: "NafathRequest",
    entityId: request.id,
    metadata: { purpose: input.purpose, last4: request.nationalIdLast4 },
    ipAddress,
  });
  return toView(request);
};

export interface NafathPollResult {
  request: NafathRequestView;
  /** Login only, the first time a completed request is read. */
  auth?: AuthResult;
  /** Verify only: the updated account. */
  user?: ReturnType<typeof toAuthUser>;
  /** Approved, but nothing to sign in to. */
  error?: "NO_LINKED_ACCOUNT" | "ALREADY_LINKED";
}

const loadForActor = async (id: string, actor: NafathActor | null) => {
  const request = await prisma.nafathRequest.findUnique({ where: { id } });
  if (!request) throw new NotFoundError("Nafath request not found");
  // Verification requests belong to the signed-in account that started them.
  if (request.purpose === "VERIFY" && request.userId !== actor?.id) {
    throw new NotFoundError("Nafath request not found");
  }
  return request;
};

/** Brings a waiting request up to date: expiry, then the provider's answer. */
const refresh = async (request: NafathRequest): Promise<NafathRequest> => {
  if (request.status !== "WAITING") return request;
  if (request.expiresAt.getTime() < Date.now()) {
    return prisma.nafathRequest.update({ where: { id: request.id }, data: { status: "EXPIRED" } });
  }
  if (env.NAFATH_MODE !== "elm") return request;

  const nationalId = pendingIds.get(request.id)?.nationalId;
  const answer = await provider().status(request, nationalId);
  if (answer.status === "WAITING") return request;
  return prisma.nafathRequest.update({
    where: { id: request.id },
    data: {
      status: answer.status,
      personNameAr: answer.person?.nameAr ?? null,
      personNameEn: answer.person?.nameEn ?? null,
    },
  });
};

/** Marks a completed request used, once. False if someone already did. */
const consume = async (id: string) => {
  const { count } = await prisma.nafathRequest.updateMany({
    where: { id, status: "COMPLETED", consumedAt: null },
    data: { consumedAt: new Date() },
  });
  return count === 1;
};

export const pollRequest = async (
  id: string,
  actor: NafathActor | null,
  ipAddress: string | null,
): Promise<NafathPollResult> => {
  assertEnabled();
  const request = await refresh(await loadForActor(id, actor));
  const view = toView(request);
  if (request.status !== "COMPLETED") return { request: view };
  pendingIds.delete(request.id);

  if (request.purpose === "VERIFY") {
    const userId = request.userId!;
    if (request.consumedAt) {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      return { request: view, user: toAuthUser(user) };
    }
    const owner = await prisma.user.findUnique({ where: { nationalIdHash: request.nationalIdHash }, select: { id: true } });
    if (owner && owner.id !== userId) return { request: view, error: "ALREADY_LINKED" };
    if (!(await consume(request.id))) {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      return { request: view, user: toAuthUser(user) };
    }
    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        identityVerifiedAt: new Date(),
        nationalIdHash: request.nationalIdHash,
        nationalIdLast4: request.nationalIdLast4,
        verifiedNameAr: request.personNameAr,
        verifiedNameEn: request.personNameEn,
      },
    });
    await createAuditLog({
      userId,
      action: "IDENTITY_VERIFIED",
      entityType: "User",
      entityId: userId,
      metadata: { method: "nafath", last4: request.nationalIdLast4 },
      ipAddress,
    });
    return { request: view, user: toAuthUser(user) };
  }

  // LOGIN: the token is handed out once; a replayed poll gets nothing.
  const user = await prisma.user.findUnique({ where: { nationalIdHash: request.nationalIdHash } });
  if (!user) return { request: view, error: "NO_LINKED_ACCOUNT" };
  if (user.suspended) throw new SuspendedAccountError();
  if (!(await consume(request.id))) {
    throw new ForbiddenError("This Nafath approval has already been used. Start again.");
  }
  await createAuditLog({
    userId: user.id,
    action: "USER_LOGIN",
    entityType: "User",
    entityId: user.id,
    metadata: { method: "nafath" },
    ipAddress,
  });
  const token = signToken({ sub: user.id, role: user.role, ver: user.tokenVersion });
  return { request: view, auth: { token, user: toAuthUser(user) } };
};

/**
 * Sandbox only: plays the part of the Nafath app on the person's phone.
 * Picking the wrong number rejects the request, as the real app does.
 */
export const sandboxDecide = async (id: string, approve: boolean, random: string | undefined) => {
  if (env.NAFATH_MODE !== "sandbox") throw new NotFoundError("Not found");
  const found = await prisma.nafathRequest.findUnique({ where: { id } });
  if (!found) throw new NotFoundError("Nafath request not found");
  const request = await refresh(found);
  if (request.status !== "WAITING") return toView(request);
  const approved = approve && random === request.random;
  const updated = await prisma.nafathRequest.update({
    where: { id },
    data: approved
      ? { status: "COMPLETED", personNameAr: "مستخدم تجريبي", personNameEn: "Sandbox User" }
      : { status: "REJECTED" },
  });
  return toView(updated);
};

/** Sellers can't list products until Nafath has confirmed who they are. */
export const sellerMustVerify = async (userId: string): Promise<boolean> => {
  if (!nafathEnabled()) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { identityVerifiedAt: true } });
  return !user?.identityVerifiedAt;
};
