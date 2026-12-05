"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/services/api-client";
import { queryKeys } from "@/constants/query-keys";
import { authApi } from "../services/authApi";
import { useAuthStore } from "../store/authStore";

export function useCurrentUser() {
  const { token, user, hydrated, setUser, clear } = useAuthStore();

  const query = useQuery({
    queryKey: queryKeys.me(token),
    queryFn: () => authApi.me(token),
    enabled: hydrated && Boolean(token),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (query.data?.user) setUser(query.data.user);
  }, [query.data, setUser]);

  useEffect(() => {
    // Only a rejected token (401) or a suspended account (403) ends the
    // session: a network blip or a backend restart must not sign anyone out.
    const err = query.error;
    if (hydrated && token && err instanceof ApiError && (err.status === 401 || err.status === 403)) clear();
  }, [query.error, hydrated, token, clear]);

  const current = query.data?.user ?? user;
  return {
    user: current,
    isLoading: !hydrated || (Boolean(token) && !current && query.isLoading),
    isAuthenticated: Boolean(token) && Boolean(current),
    /** Set when /me failed for a reason other than a rejected token. */
    connectionError:
      query.error && !(query.error instanceof ApiError && query.error.status < 500) ? query.error : null,
    retry: query.refetch,
  };
}
