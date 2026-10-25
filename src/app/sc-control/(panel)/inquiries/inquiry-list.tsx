"use client";

import { Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteInquiryAction, setInquiryStatusAction } from "@/features/inquiries/actions";
import { formatDateTime } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

export type Inquiry = { id: string; kind: "contact" | "work"; name: string; email: string; company: string | null; message: string; status: "new" | "read" | "replied" | "archived"; created_at: string };

export function InquiryList({ items }: { items: Inquiry[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (id: string, status: Inquiry["status"]) => start(async () => (await setInquiryStatusAction({ id, status }), router.refresh()));
  const remove = async (id: string) => (await confirmDialog({ title: "Delete this message?", message: "It is removed permanently.", confirmLabel: "Delete", danger: true })) && start(async () => (await deleteInquiryAction(id), router.refresh()));

  if (!items.length) return <div className="rounded-3xl border-2 border-dashed border-border bg-card py-16 text-center text-muted">No messages here.</div>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.id} className="rounded-3xl bg-card shadow-card ring-1 ring-border/60 p-4">
          <details onToggle={(e) => (e.currentTarget.open && i.status === "new" ? set(i.id, "read") : undefined)}>
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold">{i.name}</span>
              <span className="text-sm text-muted">{i.email}</span>
              {i.kind === "work" && <Badge tone="brand">Work inquiry</Badge>}
              <StatusBadge status={i.status} />
              <span className="ml-auto text-xs text-subtle">{formatDateTime(i.created_at)}</span>
              <p className="w-full truncate text-sm text-muted">{i.message}</p>
            </summary>
            <div className="mt-3 space-y-3 border-t border-border pt-3">
              {i.company && <p className="text-sm"><span className="text-muted">Company:</span> {i.company}</p>}
              <p className="break-words whitespace-pre-line">{i.message}</p>
              <div className="flex flex-wrap gap-2">
                <a href={`mailto:${i.email}?subject=${encodeURIComponent("Re: your message to Selfless Cricket")}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[0.8rem] font-semibold text-brand-fg" onClick={() => set(i.id, "replied")}>
                  <Mail className="h-4 w-4" /> Reply by email
                </a>
                {i.status !== "replied" && <Button size="sm" variant="secondary" disabled={pending} onClick={() => set(i.id, "replied")}>Mark replied</Button>}
                {i.status !== "archived" ? (
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => set(i.id, "archived")}>Archive</Button>
                ) : (
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => set(i.id, "read")}>Restore</Button>
                )}
                <Button size="sm" variant="ghost" className="text-danger" disabled={pending} onClick={() => remove(i.id)}>Delete</Button>
              </div>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
