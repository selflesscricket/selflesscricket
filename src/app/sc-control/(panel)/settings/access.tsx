"use client";

import { Laptop } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { addAdminAction, revokeOtherSessionsAction, revokeSessionAction, setAdminActiveAction } from "@/features/admins/actions";
import { relativeTime } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";
import { isSuperOwner } from "@/lib/auth/super-owner";

export type AdminRow = { id: string; email: string; name: string | null; role: "owner" | "editor"; active: boolean; last_login_at: string | null };
export type SessionRow = { id: string; admin_id: string; user_agent: string | null; created_at: string; last_seen_at: string; admin: { email: string } | null };

export function AdminUsers({ admins, canEdit, selfId }: { admins: AdminRow[]; canEdit: boolean; selfId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"editor" | "owner">("editor");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? null : (r.error ?? "Something went wrong."));
      if (r.ok) router.refresh();
    });

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border">
        {admins.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
            <span className="font-medium">{a.name ?? a.email}</span>
            {a.name && <span className="text-muted">{a.email}</span>}
            <Badge tone={a.role === "owner" ? "brand" : "neutral"}>{isSuperOwner(a.email) ? "Super owner" : a.role === "owner" ? "Owner" : "Editor"}</Badge>
            {!a.active && <Badge tone="danger">No access</Badge>}
            <span className="text-xs text-subtle">{a.last_login_at ? `Last signed in ${relativeTime(a.last_login_at)}` : "Never signed in"}</span>
            {canEdit && a.id !== selfId && !isSuperOwner(a.email) && (
              <Button size="sm" variant="ghost" className="ml-auto" disabled={pending} onClick={async () => (a.active ? await confirmDialog({ title: `Remove access for ${a.email}?`, message: "They will be signed out right away.", confirmLabel: "Remove access", danger: true }) : true) && run(() => setAdminActiveAction(a.id, !a.active))}>
                {a.active ? "Remove access" : "Restore access"}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await addAdminAction({ email, name, role });
              if (r.ok) {
                setEmail("");
                setName("");
              }
              return r;
            });
          }}
          className="grid gap-2 sm:grid-cols-[1.4fr_1fr_auto_auto]"
        >
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="editor@example.com" aria-label="Email" />
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name" />
          <Select value={role} onChange={(e) => setRole(e.target.value as "editor" | "owner")} aria-label="Role">
            <option value="editor">Editor</option>
            <option value="owner">Owner</option>
          </Select>
          <Button type="submit" disabled={pending}>Add person</Button>
        </form>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function device(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${browser} on ${os}`;
}

export function Sessions({ sessions, currentId, selfEmail }: { sessions: SessionRow[]; currentId: string; selfEmail: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-2.5 text-sm">
            <Laptop className="h-4 w-4 shrink-0 text-subtle" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{device(s.user_agent)} {s.id === currentId && <Badge tone="success">This device</Badge>}</span>
              <span className="block text-xs text-muted">{s.admin?.email} · active {relativeTime(s.last_seen_at)}</span>
            </span>
            {s.id !== currentId && (!isSuperOwner(s.admin?.email) || isSuperOwner(selfEmail)) && (
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => (await revokeSessionAction(s.id), router.refresh()))}>Sign out</Button>
            )}
          </li>
        ))}
      </ul>
      {sessions.length > 1 && (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => (await revokeOtherSessionsAction(), router.refresh()))}>
          Sign out all other devices
        </Button>
      )}
    </div>
  );
}
