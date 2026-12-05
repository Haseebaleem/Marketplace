"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/constants/query-keys";
import { identityApi } from "../services/identityApi";

/** How this deployment pays and verifies identity (cached for the session). */
export function usePublicConfig() {
  return useQuery({ queryKey: queryKeys.config, queryFn: identityApi.config, staleTime: 10 * 60_000 });
}
