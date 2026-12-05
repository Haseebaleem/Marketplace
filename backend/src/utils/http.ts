import type { Request } from "express";
import { NotFoundError } from "./errors.js";

/**
 * A named route parameter as a string. Express 5 types params as
 * `string | string[]` (wildcards can repeat), and our routes only use plain
 * `:name` segments, so anything else means the route itself is wrong.
 */
export const param = (req: Request, name: string): string => {
  const value = req.params[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new NotFoundError();
  }
  return value;
};

/** The authenticated user; only call behind `requireAuth`. */
export const currentUser = (req: Request) => {
  if (!req.user) throw new Error("currentUser() used on a route without requireAuth");
  return req.user;
};
