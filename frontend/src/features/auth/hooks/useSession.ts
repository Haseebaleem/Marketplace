"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthUser, Role } from "@marketplace/shared";
import { useAuthStore } from "../store/authStore";

export const homeForRole = (role: Role): string =>
  role === "ADMIN" ? "/admin" : role === "SUPPLIER" ? "/supplier" : "/";

/** Only same-site relative redirects (no "//evil.com"). */
export const safeNext = (next: string | null | undefined): string | null =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : null;

/**
 * Session transitions also reset the query cache, so one account never sees
 * another account's cached cart, orders or dashboard.
 */
export function useSession() {
  const qc = useQueryClient();
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const clear = useAuthStore((s) => s.clear);

  const signIn = useCallback(
    (token: string, user: AuthUser, next?: string | null) => {
      qc.clear();
      setSession(token, user);
      const target = safeNext(next);
      // A buyer page in `next` makes no sense for a supplier or an admin.
      router.push(target && user.role === "BUYER" ? target : homeForRole(user.role));
    },
    [qc, router, setSession],
  );

  const signOut = useCallback(() => {
    clear();
    qc.clear();
    router.push("/");
  }, [clear, qc, router]);

  return { signIn, signOut };
}
