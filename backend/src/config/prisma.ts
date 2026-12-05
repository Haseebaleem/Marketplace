import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "./env.js";

/**
 * Prisma 7 talks to Postgres through a driver adapter (node-postgres here)
 * instead of the old Rust query engine.
 */
// Serverless: many small instances, each with a few connections (use the
// pooled Neon/Supabase URL there). A long-running server keeps more.
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, max: process.env.VERCEL ? 3 : 10 });

// Query logging is opt-in (LOG_LEVEL=debug): logging every query at the
// default level drowns the request log in development.
export const prisma = new PrismaClient({
  adapter,
  log: env.LOG_LEVEL === "debug" ? ["query", "warn", "error"] : ["warn", "error"],
});
