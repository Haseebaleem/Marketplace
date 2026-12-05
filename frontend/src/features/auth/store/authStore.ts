"use client";

import { create } from "zustand";
import type { AuthUser } from "@marketplace/shared";
import { tokenStore } from "@/services/token-store";

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  /** False until the token has been read from localStorage on the client. */
  hydrated: boolean;
  hydrate: () => void;
  setSession: (token: string, user: AuthUser) => void;
  setUser: (user: AuthUser | null) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  hydrated: false,
  hydrate: () => set({ token: tokenStore.get(), hydrated: true }),
  setSession: (token, user) => {
    tokenStore.set(token);
    set({ token, user });
  },
  setUser: (user) => set({ user }),
  clear: () => {
    tokenStore.set(null);
    set({ token: null, user: null });
  },
}));
