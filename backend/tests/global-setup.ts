import { execSync } from "node:child_process";
import path from "node:path";
import { resolveTestDatabaseUrl } from "./test-db-url.js";

/**
 * Applies pending migrations to the test database once before the suite.
 * Non-destructive: each suite TRUNCATEs tables itself (see helpers.resetDb).
 * Create the database once with:  createdb marketplace_test
 */
export default function globalSetup() {
  const url = resolveTestDatabaseUrl();
  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(import.meta.dirname, ".."),
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
    stdio: "pipe",
  });
}
