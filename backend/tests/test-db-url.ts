import fs from "node:fs";
import path from "node:path";

/**
 * Resolves the database the test suite runs against. Uses TEST_DATABASE_URL
 * if set, otherwise derives it from DATABASE_URL (backend/.env) by swapping
 * the database name for `marketplace_test`.
 *
 * Refuses to run against anything whose database name doesn't end in
 * `_test` — the suite TRUNCATEs every table.
 */
export const resolveTestDatabaseUrl = (): string => {
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    let base = process.env.DATABASE_URL;
    if (!base) {
      const envFile = path.resolve(import.meta.dirname, "..", ".env");
      if (fs.existsSync(envFile)) {
        const line = fs
          .readFileSync(envFile, "utf8")
          .split(/\r?\n/)
          .find((l) => l.startsWith("DATABASE_URL="));
        base = line?.slice("DATABASE_URL=".length).replace(/^"|"$/g, "");
      }
    }
    if (!base) {
      throw new Error("Set TEST_DATABASE_URL or DATABASE_URL to run the tests");
    }
    const parsed = new URL(base);
    parsed.pathname = "/marketplace_test";
    url = parsed.toString();
  }
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!dbName.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against database "${dbName}" — its name must end in _test`,
    );
  }
  return url;
};
