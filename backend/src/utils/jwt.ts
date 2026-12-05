import jwt, { type SignOptions, type VerifyOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { Role } from "@marketplace/shared";

export interface JwtPayload {
  sub: string;
  role: Role;
  /** User.tokenVersion when issued; a password change bumps it and revokes the token. */
  ver: number;
}

const ISSUER = "marketplace-api";
const AUDIENCE = "marketplace-web";
// Pin the algorithm: never let the token header choose how it is verified.
const ALGORITHM = "HS256" as const;

export const signToken = (payload: JwtPayload): string => {
  const options: SignOptions = {
    algorithm: ALGORITHM,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    issuer: ISSUER,
    audience: AUDIENCE,
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
};

const verifyOptions: VerifyOptions = { algorithms: [ALGORITHM], issuer: ISSUER, audience: AUDIENCE };

export const verifyToken = (token: string): JwtPayload => {
  const decoded = jwt.verify(token, env.JWT_SECRET, verifyOptions);
  if (typeof decoded !== "object" || decoded === null) {
    throw new Error("Invalid token payload");
  }
  const { sub, role, ver } = decoded as Record<string, unknown>;
  if (typeof sub !== "string" || typeof role !== "string" || typeof ver !== "number") {
    throw new Error("Invalid token claims");
  }
  return { sub, role: role as Role, ver };
};
