"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Smartphone, XCircle } from "lucide-react";
import { nationalIdSchema, type AuthResponse, type AuthUser, type NafathPurpose, type NafathRequestView } from "@marketplace/shared";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { FormField, fieldAria } from "@/components/forms/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { queryKeys } from "@/constants/query-keys";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/utils/cn";
import { identityApi } from "../services/identityApi";

/** Nafath's mark: a simple fingerprint-in-a-shield placeholder (not the official logo). */
export function NafathMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg bg-[#0d7c66] text-white", className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6l-7-3Z" />
        <path d="M9.5 11.5a2.5 2.5 0 0 1 5 0v1.5M12 11.5v3.5" />
      </svg>
    </span>
  );
}

function Countdown({ until }: { until: string }) {
  const { t } = useI18n();
  const [left, setLeft] = useState(() => Math.max(0, Math.round((new Date(until).getTime() - Date.now()) / 1000)));
  useEffect(() => {
    const id = window.setInterval(() => setLeft(Math.max(0, Math.round((new Date(until).getTime() - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(id);
  }, [until]);
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className="num inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Clock className="size-3.5" /> {t("Expires in {time}", { time: `${mm}:${ss}` })}
    </span>
  );
}

/**
 * Development stand-in for the Nafath app on the user's phone: shows three
 * numbers and lets you pick one, exactly like the real app. Only rendered
 * when the API runs NAFATH_MODE=sandbox.
 */
function SandboxPhone({ request }: { request: NafathRequestView }) {
  const { t } = useI18n();
  const choices = useMemo(() => {
    const right = Number(request.random);
    const set = new Set([right]);
    let seed = right;
    while (set.size < 3) {
      seed = (seed * 37 + 11) % 90;
      set.add(seed + 10);
    }
    return [...set].sort((a, b) => (a * 7) % 13 - (b * 7) % 13).map(String);
  }, [request.random]);
  const decide = useMutation({ mutationFn: (v: { approve: boolean; random?: string }) => identityApi.sandboxDecide(request.id, v.approve, v.random) });
  return (
    <div className="rounded-2xl border-2 border-dashed border-warning/50 bg-warning/5 p-4">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-warning">{t("Sandbox: simulated Nafath app")}</p>
      <p className="mb-3 text-xs text-muted-foreground">{t("In production this step happens in the Nafath app on the user's phone.")}</p>
      <div className="flex flex-wrap items-center gap-2">
        {choices.map((n) => (
          <Button key={n} variant="outline" className="num w-14 text-lg" disabled={decide.isPending || decide.isSuccess} onClick={() => decide.mutate({ approve: true, random: n })}>
            {n}
          </Button>
        ))}
        <Button variant="ghost" className="text-danger" disabled={decide.isPending || decide.isSuccess} onClick={() => decide.mutate({ approve: false })}>
          {t("Reject")}
        </Button>
      </div>
    </div>
  );
}

export interface NafathFlowProps {
  purpose: NafathPurpose;
  /** Login: the session to start. */
  onSignedIn?: (auth: AuthResponse) => void;
  /** Verification: the updated account. */
  onVerified?: (user: AuthUser) => void;
  submitLabel?: string;
}

/**
 * The whole Nafath round trip: ID number → number to pick in the Nafath
 * app → wait for approval (polling) → signed in / verified.
 */
export function NafathFlow({ purpose, onSignedIn, onVerified, submitLabel }: NafathFlowProps) {
  const { t } = useI18n();
  const [nationalId, setNationalId] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [request, setRequest] = useState<NafathRequestView | null>(null);
  /** The request whose approval was already handed to the caller. */
  const handled = useRef<string | null>(null);

  const start = useMutation({
    mutationFn: identityApi.start,
    onSuccess: (data) => setRequest(data.request),
  });

  const poll = useQuery({
    queryKey: queryKeys.nafath(request?.id ?? ""),
    queryFn: () => identityApi.poll(request!.id, purpose),
    enabled: Boolean(request),
    refetchInterval: (q) => (q.state.data && q.state.data.request.status !== "WAITING" ? false : 2500),
    refetchIntervalInBackground: true,
    retry: false,
    gcTime: 0,
  });

  const status = poll.data?.request.status ?? request?.status;
  useEffect(() => {
    const data = poll.data;
    if (!data || data.request.status !== "COMPLETED" || data.error || handled.current === data.request.id) return;
    handled.current = data.request.id;
    if (data.auth) onSignedIn?.(data.auth);
    else if (data.user) onVerified?.(data.user);
  }, [poll.data, onSignedIn, onVerified]);

  const reset = () => {
    setRequest(null);
    start.reset();
  };

  if (!request) {
    return (
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = nationalIdSchema.safeParse(nationalId);
          if (!parsed.success) {
            setFieldError(parsed.error.issues[0]?.message);
            return;
          }
          setFieldError(undefined);
          start.mutate({ nationalId: parsed.data, purpose });
        }}
      >
        <FormField id="national-id" label={t("National ID or Iqama number")} error={fieldError} hint={t("10 digits. Nafath sends a request to the app on your phone.")}>
          <Input
            {...fieldAria("national-id", fieldError, true)}
            inputMode="numeric"
            autoComplete="off"
            dir="ltr"
            maxLength={12}
            className="num text-start tracking-[0.2em]"
            placeholder="1XXXXXXXXX"
            value={nationalId}
            onChange={(e) => setNationalId(e.target.value)}
          />
        </FormField>
        <ErrorAlert error={start.error} />
        <Button type="submit" className="w-full" loading={start.isPending}>
          <Smartphone /> {submitLabel ?? t("Continue with Nafath")}
        </Button>
      </form>
    );
  }

  if (status === "COMPLETED" && poll.data?.error) {
    return (
      <div className="space-y-4 text-center">
        <XCircle className="mx-auto size-10 text-warning" />
        <p className="font-semibold">
          {poll.data.error === "NO_LINKED_ACCOUNT" ? t("No account is linked to this ID yet") : t("This ID is already linked to another account")}
        </p>
        <p className="text-sm text-muted-foreground">
          {poll.data.error === "NO_LINKED_ACCOUNT"
            ? t("Sign in with your email once, then verify with Nafath from your account page. After that you can sign in with Nafath.")
            : t("Each National ID can verify one account. Contact support if this is your ID.")}
        </p>
        <Button variant="outline" onClick={reset}>{t("Start again")}</Button>
      </div>
    );
  }

  if (status === "COMPLETED") {
    return (
      <div className="space-y-2 py-4 text-center">
        <CheckCircle2 className="mx-auto size-10 text-success" />
        <p className="font-semibold">{purpose === "LOGIN" ? t("Approved. Signing you in…") : t("Your identity is verified")}</p>
      </div>
    );
  }

  if (status === "REJECTED" || status === "EXPIRED") {
    return (
      <div className="space-y-4 text-center">
        <XCircle className="mx-auto size-10 text-danger" />
        <p className="font-semibold">{status === "REJECTED" ? t("The request was rejected in Nafath") : t("The request expired")}</p>
        <p className="text-sm text-muted-foreground">{t("Make sure you pick the same number shown here, then try again.")}</p>
        <Button onClick={reset}>{t("Try again")}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3 text-center">
        <p className="text-sm text-muted-foreground">{t("Open the Nafath app and choose this number:")}</p>
        <p className="num mx-auto grid size-24 place-items-center rounded-3xl bg-[#0d7c66] text-5xl font-bold text-white shadow-lg" aria-live="polite">
          {request.random}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("Request sent for the ID ending in {last4}", { last4: request.nationalIdLast4 })}
        </p>
        <div className="flex items-center justify-center gap-3">
          <span className="inline-flex items-center gap-2 text-sm">
            <span className="size-2 animate-pulse rounded-full bg-primary" /> {t("Waiting for approval…")}
          </span>
          <Countdown until={request.expiresAt} />
        </div>
      </div>
      {request.sandbox && <SandboxPhone request={request} />}
      <ErrorAlert error={poll.error} />
      <Button variant="ghost" className="w-full" onClick={reset}>{t("Cancel")}</Button>
    </div>
  );
}
