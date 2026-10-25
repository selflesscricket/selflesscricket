"use client";

import { AlertTriangle, HelpCircle, Info, Link2 } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Portal, useScrollLock } from "@/components/layout/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type DialogOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button and warning icon, for deleting or removing things. */
  danger?: boolean;
};
type PromptOptions = DialogOptions & { defaultValue?: string; placeholder?: string };
type Request = PromptOptions & { id: number; kind: "confirm" | "prompt" | "alert"; resolve: (value: string | boolean | null) => void };

// One dialog at a time, shared by the whole page; <ConfirmHost /> in the root layout draws it.
let current: Request | null = null;
let nextId = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function open<T>(kind: Request["kind"], options: PromptOptions, cancelled: T): Promise<T> {
  current?.resolve(current.kind === "prompt" ? null : false);
  return new Promise((resolve) => {
    current = { ...options, id: ++nextId, kind, resolve: (v) => resolve((v ?? cancelled) as T) };
    emit();
  });
}

/** The site's replacement for window.confirm: resolves true when the person confirms. */
export const confirmDialog = (options: DialogOptions) => open<boolean>("confirm", options, false);
/** Replacement for window.prompt: resolves the text entered, or null when cancelled. */
export const promptDialog = (options: PromptOptions) => open<string | null>("prompt", options, null);
/** Replacement for window.alert: a message with a single OK button. */
export const alertDialog = (options: DialogOptions) => open<boolean>("alert", options, false).then(() => undefined);

function close(value: string | boolean | null) {
  const req = current;
  current = null;
  emit();
  req?.resolve(value);
}

export function ConfirmHost() {
  const req = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
    () => null,
  );
  useScrollLock(!!req);

  useEffect(() => {
    if (!req) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(req.kind === "prompt" ? null : false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [req]);

  // Keyed by request, so the text box starts fresh for every prompt.
  return req ? <Dialog key={req.id} req={req} /> : null;
}

function Dialog({ req }: { req: Request }) {
  const [value, setValue] = useState(req.defaultValue ?? "");
  const focusRef = useRef<HTMLButtonElement & HTMLInputElement>(null);
  useEffect(() => {
    requestAnimationFrame(() => {
      focusRef.current?.focus();
      if (req.kind === "prompt") focusRef.current?.select();
    });
  }, [req]);

  const cancel = () => close(req.kind === "prompt" ? null : false);
  const ok = () => close(req.kind === "prompt" ? value : true);
  const Icon = req.danger ? AlertTriangle : req.kind === "prompt" ? Link2 : req.kind === "alert" ? Info : HelpCircle;

  return (
    <Portal>
      <div className="fixed inset-0 z-[100] grid place-items-end p-3 sm:place-items-center sm:p-6">
        <button type="button" aria-label="Close" tabIndex={-1} onClick={cancel} className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-sm" />
        <form
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
          aria-describedby={req.message ? "dialog-message" : undefined}
          onSubmit={(e) => (e.preventDefault(), ok())}
          className="relative w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl animate-pop sm:p-7"
        >
          <div className="flex gap-4">
            <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", req.danger ? "bg-danger/12 text-danger" : "bg-brand/12 text-brand-text")}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 id="dialog-title" className="font-display text-lg font-extrabold tracking-tight">{req.title}</h2>
              {req.message && <p id="dialog-message" className="mt-1.5 text-sm text-muted">{req.message}</p>}
            </div>
          </div>
          {req.kind === "prompt" && (
            <Input ref={focusRef} value={value} onChange={(e) => setValue(e.target.value)} placeholder={req.placeholder} aria-label={req.title} className="mt-5 h-11" />
          )}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {req.kind !== "alert" && <Button variant="secondary" onClick={cancel}>{req.cancelLabel ?? "Cancel"}</Button>}
            <Button ref={req.kind === "prompt" ? undefined : focusRef} type="submit" variant={req.danger ? "danger" : "primary"}>
              {req.confirmLabel ?? (req.kind === "alert" ? "OK" : "Confirm")}
            </Button>
          </div>
        </form>
      </div>
    </Portal>
  );
}
