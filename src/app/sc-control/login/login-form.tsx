"use client";

import { ArrowLeft, ArrowRight, Loader2, Mail, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { requestCodeAction, verifyCodeAction } from "@/features/auth/actions";
import { FREE_RESENDS } from "@/lib/auth/limits";
import { cn } from "@/lib/utils";

export function LoginForm() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  // The resend wait only starts after a few codes, so a slow first email can simply be requested again.
  const [sent, setSent] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = () =>
    start(async () => {
      setError(null);
      const r = await requestCodeAction(email);
      if (r.ok) {
        setStep("code");
        setCode("");
        const n = sent + 1;
        setSent(n);
        if (n >= FREE_RESENDS) setCooldown(r.cooldown);
      } else {
        setError(r.error);
        if (r.cooldown) setCooldown(r.cooldown);
      }
    });

  const verify = (value = code) =>
    start(async () => {
      setError(null);
      const r = await verifyCodeAction(email, value);
      // On success the action redirects; we only get here on failure.
      if (r && !r.ok) {
        setError(r.error);
        setCode("");
      }
    });

  if (step === "email") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="space-y-6"
      >
        <div>
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/12 text-brand-text">
            <Mail className="h-6 w-6" />
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Welcome back</h1>
          <p className="mt-1.5 text-muted">Enter your email and we&apos;ll send you a 6-digit sign-in code. No password needed.</p>
        </div>
        <div className="space-y-2">
          <label htmlFor="email" className="text-sm font-semibold">Email address</label>
          <Input id="email" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-12 text-base" />
          {error && <p className="text-sm font-medium text-danger" role="alert">{error}</p>}
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={pending || !email || cooldown > 0}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {cooldown > 0 ? `Wait ${cooldown}s` : "Send me a code"}
          {!pending && cooldown <= 0 && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
    );
  }

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => (setStep("email"), setError(null), setSent(0))} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Change email
      </button>
      <div>
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/12 text-brand-text">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Check your inbox</h1>
        <p className="mt-1.5 text-muted">
          If <strong className="text-fg">{email}</strong> is authorised, a code is on its way. It expires in 10 minutes.
        </p>
      </div>
      <CodeInput
        value={code}
        disabled={pending}
        onChange={(v) => {
          setCode(v);
          if (v.length === 6) verify(v);
        }}
      />
      {error && <p className="text-center text-sm font-medium text-danger" role="alert">{error}</p>}
      <Button size="lg" className="w-full" disabled={pending || code.length !== 6} onClick={() => verify()}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Verify &amp; sign in
      </Button>
      <p className="text-center text-sm text-muted">
        Didn&apos;t get it?{" "}
        <button type="button" onClick={send} disabled={pending || cooldown > 0} className="font-bold text-brand-text disabled:text-subtle">
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Send a new code"}
        </button>
      </p>
    </div>
  );
}

/** Six boxes backed by one real input, so paste, autofill (one-time-code) and screen readers all work. */
function CodeInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(true);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        disabled={disabled}
        aria-label="6-digit code"
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => {
          const active = focused && (i === value.length || (i === 5 && value.length === 6));
          return (
            <span
              key={i}
              className={cn(
                "flex aspect-[4/5] items-center justify-center rounded-2xl bg-card font-display text-2xl font-extrabold ring-1 transition",
                active ? "ring-2 ring-brand" : value[i] ? "ring-fg/30" : "ring-border",
              )}
            >
              {value[i] ?? (active ? <span className="h-6 w-0.5 animate-pulse bg-brand" /> : "")}
            </span>
          );
        })}
      </div>
    </div>
  );
}
