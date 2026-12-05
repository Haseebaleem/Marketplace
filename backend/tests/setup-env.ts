import os from "node:os";
import path from "node:path";
import { resolveTestDatabaseUrl } from "./test-db-url.js";

// Runs before any module is imported in each test file, so config/env.ts
// sees these values.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = resolveTestDatabaseUrl();
process.env.JWT_SECRET ??= "test-secret-that-is-definitely-longer-than-32-chars";
process.env.JOBS_ENABLED = "false";
process.env.LOG_LEVEL = "error";
process.env.BCRYPT_ROUNDS = "8";
process.env.RATE_LIMIT_AUTH_MAX = "10000";
process.env.RATE_LIMIT_CHECKOUT_MAX = "10000";
process.env.ORDER_EXPIRY_HOURS = "24";
process.env.MAIL_HOST = "";
process.env.UPLOADS_DIR = path.join(os.tmpdir(), "marketplace-test-uploads");
// Payments and Nafath: the defaults, pinned so a developer's .env can't change them.
process.env.PAYMENT_PROVIDER = "mock";
process.env.MOYASAR_SECRET_KEY = "sk_test_unit_tests_only";
process.env.MOYASAR_API_URL = "https://api.moyasar.test/v1";
process.env.API_PUBLIC_URL = "https://api.example.test";
process.env.NAFATH_MODE = "sandbox";
process.env.IDENTITY_HASH_KEY = "test-identity-hash-key-0123456789abcdef";
// Response cache: in-process only (cache.test.ts turns it on), never a dev Redis.
process.env.REDIS_URL = "";
process.env.INTERNAL_API_KEY = "";
