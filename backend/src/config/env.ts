import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

// Treat empty strings ("MAIL_PORT=" copied straight from .env.example) as
// unset, so optional values don't fail validation or coerce to 0.
const emptyToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const booleanFlag = (fallback: boolean) =>
  z.preprocess((v) => {
    const cleaned = emptyToUndefined(v);
    if (cleaned === undefined) return fallback;
    return String(cleaned).toLowerCase() === "true";
  }, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters for security"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  FRONTEND_URL: z.string().default("http://localhost:3000"),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(15).default(10),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_CHECKOUT_MAX: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  /** Reverse proxies in front of the API (load balancer, CDN): needed for real client IPs. */
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),
  /** Requests per IP per minute across the whole API (bursts from one client). */
  RATE_LIMIT_API_MAX: z.coerce.number().int().positive().default(300),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(24 * 60).default(30),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  MAIL_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
  MAIL_PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().optional(),
  ),
  MAIL_USER: z.preprocess(emptyToUndefined, z.string().optional()),
  MAIL_PASS: z.preprocess(emptyToUndefined, z.string().optional()),
  MAIL_SECURE: booleanFlag(false),
  MAIL_FROM: z.preprocess(
    emptyToUndefined,
    z.string().default("Marketplace <no-reply@marketplace.local>"),
  ),
  // Background jobs (email queue processor, pending-order expiry).
  JOBS_ENABLED: booleanFlag(true),
  /**
   * Shared secret the Next.js server sends (X-Internal-Key) on server-side
   * renders. All of them come from one IP, so they skip the per-IP API limit.
   */
  INTERNAL_API_KEY: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
  /**
   * Redis for the response cache, e.g. redis://localhost:6379. Empty: in-process
   * cache. Upstash on Vercel provides the URL as KV_URL, which is used as a fallback.
   */
  REDIS_URL: z.preprocess((v) => emptyToUndefined(v) ?? emptyToUndefined(process.env.KV_URL), z.string().url().optional()),
  /**
   * Secret for GET /api/v1/internal/jobs (Vercel Cron sends it as a Bearer
   * token). That endpoint runs the background jobs where nothing can run
   * them on a timer (serverless). Empty: the endpoint is disabled.
   */
  CRON_SECRET: z.preprocess(emptyToUndefined, z.string().min(16).optional()),
  /**
   * Public demo: allows the test card form (PAYMENT_PROVIDER=mock) and the
   * simulated Nafath (NAFATH_MODE=sandbox) in production, and lets the seed
   * create demo stores. Never enable on a store that takes real orders.
   */
  DEMO_MODE: booleanFlag(false),
  /** Cache public catalogue responses. Off in tests, which write to the DB directly. */
  CACHE_ENABLED: booleanFlag(process.env.NODE_ENV !== "test"),
  EMAIL_JOB_INTERVAL_MS: z.coerce.number().int().min(1000).default(30_000),
  EMAIL_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  ORDER_EXPIRY_HOURS: z.coerce.number().positive().default(24),
  /** Platform commission on each store's part of an order (0.1 = 10%). */
  COMMISSION_RATE: z.coerce.number().min(0).max(0.5).default(0.1),
  /**
   * Days after delivery before a store's part can be paid out: the buyer's
   * return window (7 days under the KSA E-Commerce Law). 0 pays on delivery.
   */
  PAYOUT_HOLD_DAYS: z.coerce.number().int().min(0).max(60).default(7),

  // ZATCA e-invoicing: the seller on every tax invoice (the marketplace).
  ZATCA_SELLER_NAME: z.string().min(1).default("Marketplace"),
  /** 15 digits, starting and ending with 3. The default is ZATCA's sandbox example. */
  ZATCA_VAT_NUMBER: z.string().regex(/^3\d{13}3$/, "ZATCA_VAT_NUMBER must be 15 digits starting and ending with 3").default("399999999900003"),
  ZATCA_CR_NUMBER: z.string().default("1010010000"),
  ZATCA_STREET: z.string().default("King Fahd Road"),
  ZATCA_BUILDING: z.string().default("1234"),
  ZATCA_DISTRICT: z.string().default("Al Olaya"),
  ZATCA_CITY: z.string().default("Riyadh"),
  ZATCA_POSTAL_CODE: z.string().default("12211"),
  ORDER_EXPIRY_JOB_INTERVAL_MS: z.coerce.number().int().min(1000).default(5 * 60_000),

  /** Public address of this API (Moyasar posts payment callbacks to it). */
  API_PUBLIC_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),

  // ── Payments ──────────────────────────────────────────────────────────
  /** "mock": built-in test card form (development only). "moyasar": hosted checkout. */
  PAYMENT_PROVIDER: z.enum(["mock", "moyasar"]).default("mock"),
  MOYASAR_SECRET_KEY: z.preprocess(emptyToUndefined, z.string().regex(/^sk_(test|live)_/, "must start with sk_test_ or sk_live_").optional()),
  MOYASAR_API_URL: z.string().url().default("https://api.moyasar.com/v1"),

  // ── Nafath identity verification ──────────────────────────────────────
  /**
   * "sandbox": simulated Nafath app, for development and demos (refused in production).
   * "elm": the real Nafath API, after onboarding with Elm/NIC.
   * "off": no Nafath; sellers are not asked to verify.
   */
  NAFATH_MODE: z.enum(["sandbox", "elm", "off"]).default("sandbox"),
  NAFATH_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  NAFATH_APP_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  NAFATH_APP_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Service name agreed with Elm for this integration. */
  NAFATH_SERVICE: z.string().default("Login"),
  /** How long the user has to approve in the Nafath app. */
  NAFATH_REQUEST_TTL_SECONDS: z.coerce.number().int().min(30).max(600).default(180),
  /**
   * Secret used to hash national ID numbers (HMAC-SHA256), so the database
   * never holds them in clear. Changing it breaks the link to verified IDs.
   */
  IDENTITY_HASH_KEY: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    // eslint-disable-next-line no-console
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

/**
 * Production must not boot with development defaults. Hard failures for
 * anything that weakens security; warnings for things that only degrade it.
 */
if (env.NODE_ENV === "production") {
  const problems: string[] = [];
  const warnings: string[] = [];
  const secret = env.JWT_SECRET.toLowerCase();
  if (/please-replace|changeme|change-me|your-secret|example/.test(secret) || new Set(env.JWT_SECRET).size < 12) {
    problems.push("JWT_SECRET looks like a placeholder. Generate one with: openssl rand -base64 48");
  }
  const origins = env.FRONTEND_URL.split(",").map((s) => s.trim());
  if (origins.some((o) => !o.startsWith("https://"))) {
    warnings.push("FRONTEND_URL should use https:// in production.");
  }
  if (env.BCRYPT_ROUNDS < 10) problems.push("BCRYPT_ROUNDS must be at least 10 in production.");
  if (!env.MAIL_HOST) warnings.push("MAIL_HOST is not set: emails (password resets, order updates) are only logged, never sent.");
  if (env.LOG_LEVEL === "debug") warnings.push("LOG_LEVEL=debug logs every SQL query; use info in production.");
  if (env.PAYMENT_PROVIDER === "mock") {
    (env.DEMO_MODE ? warnings : problems).push("PAYMENT_PROVIDER=mock accepts fake cards. Set PAYMENT_PROVIDER=moyasar in production.");
  }
  if (env.PAYMENT_PROVIDER === "moyasar" && !env.MOYASAR_SECRET_KEY) problems.push("MOYASAR_SECRET_KEY is required when PAYMENT_PROVIDER=moyasar.");
  if (env.MOYASAR_SECRET_KEY?.startsWith("sk_test_")) warnings.push("MOYASAR_SECRET_KEY is a test key: no real money is collected.");
  if (!env.API_PUBLIC_URL) warnings.push("API_PUBLIC_URL is not set: Moyasar cannot notify the API, payments are confirmed only when the buyer returns.");
  if (env.DEMO_MODE) warnings.push("DEMO_MODE is on: demo payments and simulated Nafath. Do not take real orders.");
  if (env.NAFATH_MODE === "sandbox") (env.DEMO_MODE ? warnings : problems).push("NAFATH_MODE=sandbox lets anyone verify any ID. Use elm (with Elm credentials) or off in production.");
  if (env.NAFATH_MODE === "elm" && (!env.NAFATH_BASE_URL || !env.NAFATH_APP_ID || !env.NAFATH_APP_KEY)) problems.push("NAFATH_BASE_URL, NAFATH_APP_ID and NAFATH_APP_KEY are required when NAFATH_MODE=elm.");
  if (env.NAFATH_MODE !== "off" && !env.IDENTITY_HASH_KEY) problems.push("IDENTITY_HASH_KEY is required for Nafath. Generate one with: openssl rand -base64 48");

  for (const w of warnings) {
    // eslint-disable-next-line no-console
    console.warn(`[config] ${w}`);
  }
  if (problems.length > 0) {
    // eslint-disable-next-line no-console
    console.error("Refusing to start in production:");
    // eslint-disable-next-line no-console
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
}
export type Env = typeof env;

export const corsOrigins = env.FRONTEND_URL.split(",")
  .map((s) => s.trim())
  .filter((s) => s.length > 0);
