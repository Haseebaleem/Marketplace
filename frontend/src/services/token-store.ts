import { STORAGE_KEYS } from "@/constants/storage";

/** The JWT lives in localStorage; every read is guarded for server rendering. */
export const tokenStore = {
  get(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(STORAGE_KEYS.token);
  },
  set(token: string | null): void {
    if (typeof window === "undefined") return;
    if (token === null) window.localStorage.removeItem(STORAGE_KEYS.token);
    else window.localStorage.setItem(STORAGE_KEYS.token, token);
  },
};
