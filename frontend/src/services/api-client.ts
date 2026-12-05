import { env } from "@/config/env";
import { LOCALE_COOKIE, readCookie, resolveLocale } from "@/i18n/config";
import { ar } from "@/i18n/ar";
import { translate } from "@/i18n/translate";
import { tokenStore } from "./token-store";

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorDetail[];

  constructor(message: string, status: number, code: string, details?: ApiErrorDetail[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Used when the server's message has no Arabic translation (it names data, e.g. a product). */
const CODE_FALLBACK: Record<string, string> = {
  VALIDATION_ERROR: "Please check the highlighted fields.",
  UNAUTHORIZED: "Please sign in to continue.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  CONFLICT: "This conflicts with existing data.",
  INSUFFICIENT_STOCK: "Some items don't have enough stock.",
  INVALID_TRANSITION: "This action isn't available for the order right now.",
  RATE_LIMIT_EXCEEDED: "Too many attempts. Please wait before trying again.",
  PAYMENT_DECLINED: "Your card was declined. Try a different card.",
  PAYMENT_GATEWAY_ERROR: "The payment service is unavailable. Please try again in a moment.",
  IDENTITY_VERIFICATION_REQUIRED: "Verify your identity with Nafath before listing products",
  SUSPENDED_ACCOUNT: "Your account has been suspended",
  INTERNAL_ERROR: "Something went wrong",
};

/** The page's language, from the cookie (English on the server). */
const currentLocale = () => resolveLocale(readCookie(LOCALE_COOKIE) ?? (typeof document === "undefined" ? "en" : null));

/** Server text in the visitor's language: its translation, else a message for its error code. */
export const localizeServerMessage = (message: string, code?: string): string => {
  const locale = currentLocale();
  if (locale === "en" || ar[message] !== undefined) return translate(locale, message);
  return translate(locale, (code && CODE_FALLBACK[code]) || message);
};

/** Best human-readable message for a failed request, in the page's language. */
export const errorMessage = (err: unknown, fallback = "Something went wrong"): string => {
  if (err instanceof ApiError) {
    const main = localizeServerMessage(err.message, err.code);
    if (err.code === "INSUFFICIENT_STOCK" && err.details?.length && currentLocale() === "en") {
      return `${main} ${err.details.map((d) => d.message).join("; ")}`;
    }
    return main;
  }
  if (err instanceof TypeError) return localizeServerMessage("Can't reach the server. Please check your connection and try again.");
  if (err instanceof Error && err.message) return localizeServerMessage(err.message);
  return localizeServerMessage(fallback);
};

export const isNotFound = (err: unknown) => err instanceof ApiError && err.status === 404;

interface RequestOptions extends Omit<RequestInit, "body"> {
  /** JSON-serialised unless it is FormData (multipart uploads). */
  body?: unknown;
  /** Override the stored token; `null` sends the request anonymously. */
  token?: string | null;
  /** Base URL; server components pass env.SERVER_API_URL. */
  baseUrl?: string;
}

export const apiFetch = async <T,>(
  path: string,
  { body, token, headers, baseUrl = env.API_URL, ...init }: RequestOptions = {},
): Promise<T> => {
  const authToken = token === undefined ? tokenStore.get() : token;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      // The browser sets the multipart boundary itself for FormData.
      ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      // Server-side renders identify the web server, so the API doesn't count
      // every visitor's page against the server's single IP.
      ...(typeof window === "undefined" && process.env.INTERNAL_API_KEY ? { "X-Internal-Key": process.env.INTERNAL_API_KEY } : {}),
      ...(headers as Record<string, string> | undefined),
    },
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const e = (payload ?? {}) as { error?: string; code?: string; details?: ApiErrorDetail[] };
    throw new ApiError(
      e.error ?? `Request failed with status ${response.status}`,
      response.status,
      e.code ?? "UNKNOWN_ERROR",
      e.details,
    );
  }
  return payload as T;
};

type QueryValue = string | number | boolean | undefined | null;

/** "?a=1&b=2", skipping empty values. */
export const toQuery = (params: Record<string, QueryValue>) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
};
