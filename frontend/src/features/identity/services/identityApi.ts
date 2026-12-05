import type { AuthResponse, AuthUser, NafathRequestView, NafathStartInput, PublicConfig } from "@marketplace/shared";
import { apiFetch } from "@/services/api-client";

export interface NafathPoll {
  request: NafathRequestView;
  auth?: AuthResponse;
  user?: AuthUser;
  error?: "NO_LINKED_ACCOUNT" | "ALREADY_LINKED";
}

export const identityApi = {
  config: () => apiFetch<PublicConfig>("/config", { token: null }),
  /** Login requests go out anonymously; verification requests carry the session. */
  start: (input: NafathStartInput) =>
    apiFetch<{ request: NafathRequestView }>("/auth/nafath/requests", {
      method: "POST",
      body: input,
      ...(input.purpose === "LOGIN" ? { token: null } : {}),
    }),
  poll: (id: string, purpose: NafathStartInput["purpose"]) =>
    apiFetch<NafathPoll>(`/auth/nafath/requests/${id}`, purpose === "LOGIN" ? { token: null } : {}),
  sandboxDecide: (id: string, approve: boolean, random?: string) =>
    apiFetch<{ request: NafathRequestView }>(`/auth/nafath/requests/${id}/sandbox`, {
      method: "POST",
      body: { approve, random },
      token: null,
    }),
};
