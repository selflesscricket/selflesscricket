"use client";

import { ArrowRight, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { deleteRedirectAction, saveRedirectAction } from "@/features/redirects/actions";
import { confirmDialog } from "@/components/ui/confirm";

export type Redirect = { id: string; from_path: string; to_path: string; status_code: number; hits: number; created_at: string };

export function RedirectManager({ items }: { items: Redirect[] }) {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [code, setCode] = useState<301 | 302>(301);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveRedirectAction({ from_path: from, to_path: to, status_code: code });
      if (!r.ok) return setError(r.error ?? "Could not save.");
      setFrom("");
      setTo("");
      setError(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <Panel title="Add a redirect">
        <form onSubmit={add} className="grid gap-2 md:grid-cols-[1fr_auto_1fr_auto_auto] md:items-center">
          <Input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="/old-path" aria-label="Old path" required />
          <ArrowRight className="hidden h-4 w-4 text-subtle md:block" />
          <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="/posts/new-slug" aria-label="New path" required />
          <Select value={code} onChange={(e) => setCode(Number(e.target.value) as 301 | 302)} aria-label="Type">
            <option value={301}>Permanent</option>
            <option value={302}>Temporary</option>
          </Select>
          <Button type="submit" disabled={pending}>Add</Button>
        </form>
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      </Panel>
      <div className="rounded-3xl bg-card shadow-card ring-1 ring-border/60">
        <ul className="divide-y divide-border">
          {items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
              <code className="break-all">{r.from_path}</code>
              <ArrowRight className="h-3 w-3 text-subtle" />
              <code className="break-all text-brand-text">{r.to_path}</code>
              <span className="text-xs text-subtle">{r.status_code === 301 ? "permanent" : "temporary"} · used {r.hits}×</span>
              <Button variant="ghost" size="sm" className="ml-auto text-danger" aria-label="Delete redirect" disabled={pending} onClick={async () => (await confirmDialog({ title: "Delete this redirect?", confirmLabel: "Delete", danger: true })) && start(async () => (await deleteRedirectAction(r.id), router.refresh()))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
          {!items.length && <li className="p-8 text-center text-sm text-muted">No redirects yet. Existing article URLs were kept unchanged, so none are needed.</li>}
        </ul>
      </div>
    </div>
  );
}
