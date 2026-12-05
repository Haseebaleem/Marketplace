import type { ContactInput, TrackedOrder, TrackOrderInput } from "@marketplace/shared";
import { apiFetch } from "@/services/api-client";

export const supportApi = {
  contact: (input: ContactInput) => apiFetch<{ ok: true; message: string }>("/contact", { method: "POST", body: input }),
  track: (input: TrackOrderInput) => apiFetch<{ order: TrackedOrder }>("/track-order", { method: "POST", body: input, token: null }),
};
