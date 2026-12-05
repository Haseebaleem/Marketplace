import type {
  AuthResponse,
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "@marketplace/shared";
import { apiFetch } from "@/services/api-client";

export const authApi = {
  register: (input: RegisterInput) => apiFetch<AuthResponse>("/auth/register", { method: "POST", body: input }),
  login: (input: LoginInput) => apiFetch<AuthResponse>("/auth/login", { method: "POST", body: input }),
  me: (token?: string | null) => apiFetch<{ user: AuthResponse["user"] }>("/auth/me", { token }),
  changePassword: (input: ChangePasswordInput) => apiFetch<AuthResponse>("/auth/change-password", { method: "POST", body: input }),
  forgotPassword: (input: ForgotPasswordInput) =>
    apiFetch<{ ok: true; message: string }>("/auth/forgot-password", { method: "POST", body: input, token: null }),
  resetPassword: (input: ResetPasswordInput) => apiFetch<{ ok: true }>("/auth/reset-password", { method: "POST", body: input, token: null }),
};
