"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Kind = "contact" | "work";

export function InquiryForm({ initialKind = "contact" }: { initialKind?: Kind }) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [renderedAt] = useState(() => Date.now());
  const [state, setState] = useState<{ status: "idle" | "sending" | "done" | "error"; message?: string; fields?: Record<string, string> }>({ status: "idle" });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, name: f.get("name"), email: f.get("email"), company: f.get("company") ?? "", message: f.get("message"), website: f.get("website"), renderedAt }),
      });
      const d = (await res.json()) as { error?: string; fields?: Record<string, string> };
      if (!res.ok) return setState({ status: "error", message: d.error, fields: d.fields });
      setState({ status: "done" });
    } catch {
      setState({ status: "error", message: "Network problem. Please try again." });
    }
  };

  if (state.status === "done") {
    return (
      <div className="rounded-3xl bg-card p-10 text-center shadow-card ring-1 ring-border/60" role="status">
        <CheckCircle2 className="mx-auto h-14 w-14 text-success" />
        <p className="mt-3 font-display text-xl font-bold">Message sent</p>
        <p className="mt-1 text-muted">Thanks for getting in touch. We will reply by email.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-3xl bg-card p-5 shadow-card ring-1 ring-border/60 sm:p-8">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1" role="tablist" aria-label="Inquiry type">
        {(["contact", "work"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            onClick={() => setKind(k)}
            className={cn("h-10 rounded-full text-sm font-bold transition", kind === k ? "bg-brand text-brand-fg shadow-sm" : "text-muted hover:text-fg")}
          >
            {k === "contact" ? "General / story tip" : "Work inquiry"}
          </button>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" htmlFor="i-name" error={state.fields?.name}>
          <Input id="i-name" name="name" required autoComplete="name" maxLength={100} />
        </Field>
        <Field label="Email" htmlFor="i-email" error={state.fields?.email}>
          <Input id="i-email" name="email" type="email" required autoComplete="email" maxLength={254} />
        </Field>
      </div>
      {kind === "work" && (
        <Field label="Brand or company (optional)" htmlFor="i-company" error={state.fields?.company}>
          <Input id="i-company" name="company" maxLength={120} autoComplete="organization" />
        </Field>
      )}
      <Field label={kind === "work" ? "Tell us about the collaboration" : "Message"} htmlFor="i-message" error={state.fields?.message}>
        <Textarea id="i-message" name="message" required rows={6} maxLength={5000} />
      </Field>
      <div className="hidden" aria-hidden>
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.status === "error" && !state.fields && <p className="text-sm text-danger" role="alert">{state.message ?? "Could not send your message."}</p>}
      <Button type="submit" size="lg" disabled={state.status === "sending"} className="w-full sm:w-auto">
        {state.status === "sending" && <Loader2 className="h-4 w-4 animate-spin" />} Send message
      </Button>
    </form>
  );
}
