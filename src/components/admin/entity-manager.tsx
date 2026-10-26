"use client";

import { ArrowDown, ArrowUp, Check, Pencil, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { MediaField, type PickedMedia } from "@/components/admin/media/media-field";
import { MultiSelect } from "@/components/admin/editor/multi-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { deleteEntityAction, reorderCategoriesAction, saveEntityAction, type EntityKind } from "@/features/taxonomy/actions";
import { cn } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

export type EntityField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "number" | "checkbox" | "select" | "media" | "multiselect";
  hint?: string;
  options?: { value: string; label: string }[];
  /** For media fields: the key holding the preview object on each item. */
  mediaKey?: string;
};

type Item = Record<string, unknown> & { id: string; name: string; slug: string };

/**
 * List + edit form for one kind of taxonomy (categories, players, teams…). Field definitions come from
 * the page, so every kind shares the same simple workflow.
 */
export function EntityManager({
  kind,
  singular,
  items,
  fields,
  publicPrefix,
  sortable = false,
  counts,
  fixed,
}: {
  kind: EntityKind;
  singular: string;
  items: Item[];
  fields: EntityField[];
  publicPrefix: string;
  sortable?: boolean;
  counts?: Record<string, number>;
  /** Values saved with every entry, not shown in the form (e.g. tag_group for the Politicians page). */
  fixed?: Record<string, unknown>;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLElement>(null);
  // Opening the form also brings it into view (on phones it sits below the list).
  const open = (target: Item | "new") => {
    setNotice(null);
    setEditing(target);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const [order, setOrder] = useState(items.map((i) => i.id));
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const list = (sortable ? order.map((id) => byId.get(id)!).filter(Boolean) : items).filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));

  const move = (id: string, dir: -1 | 1) => {
    const idx = order.indexOf(id);
    const next = [...order];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    setOrder(next);
    start(async () => {
      await reorderCategoriesAction(next);
      router.refresh();
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 rounded-3xl bg-card shadow-card ring-1 ring-border/60">
        <div className="flex gap-2 border-b border-border p-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-subtle" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${items.length} ${singular.toLowerCase()}s…`} className="pl-9" aria-label="Search" />
          </div>
          <Button onClick={() => open("new")} className="shrink-0"><Plus className="h-4 w-4" /> Add</Button>
        </div>
        <ul className="divide-y divide-border">
          {list.map((item) => (
            // Phones: name on its own line, details and buttons wrap underneath. Wider screens: one row.
            <li key={item.id} className={cn("flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2.5 sm:flex-nowrap", editing !== "new" && editing?.id === item.id && "bg-brand-soft")}>
              <button type="button" onClick={() => open(item)} className="min-w-0 basis-full text-left sm:flex-1 sm:basis-auto">
                <span className="block truncate font-medium">{item.name}</span>
                <span className="block truncate text-xs text-muted">{publicPrefix}{item.slug}</span>
              </button>
              {typeof item.article_type === "string" && <Badge tone={item.article_type === "politics" ? "brand" : "neutral"}>{item.article_type === "politics" ? "Politics" : "Cricket"}</Badge>}
              {item.active === false && <Badge>Hidden</Badge>}
              {counts && (
                <span className="shrink-0 text-xs text-subtle tabular-nums" title="Stories linked to it">
                  {counts[item.id] ?? 0} {(counts[item.id] ?? 0) === 1 ? "story" : "stories"}
                </span>
              )}
              <Button variant="ghost" size="sm" onClick={() => open(item)} aria-label={`Edit ${item.name}`} className="ml-auto sm:ml-0">
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
              {sortable && !q && (
                <span className="flex shrink-0">
                  <Button variant="ghost" size="sm" aria-label="Move up" disabled={pending} onClick={() => move(item.id, -1)}><ArrowUp className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" aria-label="Move down" disabled={pending} onClick={() => move(item.id, 1)}><ArrowDown className="h-4 w-4" /></Button>
                </span>
              )}
            </li>
          ))}
          {!list.length && <li className="p-8 text-center text-sm text-muted">Nothing here yet.</li>}
        </ul>
      </div>
      <aside ref={formRef} className="scroll-mt-20 lg:sticky lg:top-6 lg:self-start">
        {notice && !editing && (
          <p className="mb-3 flex items-start gap-2 rounded-2xl bg-success/10 p-3 text-sm font-medium text-success" role="status">
            <Check className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
          </p>
        )}
        {editing ? (
          <EntityForm
            key={editing === "new" ? "new" : editing.id}
            kind={kind}
            singular={singular}
            item={editing === "new" ? null : editing}
            fields={fields}
            fixed={fixed}
            publicPrefix={publicPrefix}
            onDone={(saved) => {
              setEditing(null);
              setNotice(saved === "updated" ? `Updated. Every story linked to this ${singular.toLowerCase()} now shows the new details.` : saved === "added" ? `${singular} added.` : saved === "deleted" ? `${singular} deleted.` : null);
              router.refresh();
            }}
          />
        ) : (
          <p className="rounded-3xl border-2 border-dashed border-border p-6 text-center text-sm text-muted">Select an entry to edit it, or add a new one.</p>
        )}
      </aside>
    </div>
  );
}

function EntityForm({ kind, singular, item, fields, fixed, publicPrefix, onDone }: { kind: EntityKind; singular: string; item: Item | null; fields: EntityField[]; fixed?: Record<string, unknown>; publicPrefix: string; onDone: (saved?: "updated" | "added" | "deleted") => void }) {
  const [values, setValues] = useState<Record<string, unknown>>(() => {
    const v: Record<string, unknown> = { name: item?.name ?? "", slug: item?.slug ?? "" };
    for (const f of fields) v[f.name] = item?.[f.name] ?? (f.type === "checkbox" ? true : f.type === "multiselect" ? [] : f.type === "select" ? f.options?.[0]?.value ?? "" : "");
    return v;
  });
  const [media, setMedia] = useState<Record<string, PickedMedia | null>>(() =>
    Object.fromEntries(fields.filter((f) => f.type === "media").map((f) => [f.name, (item?.[f.mediaKey ?? ""] as PickedMedia | null) ?? null])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveEntityAction(kind, { ...values, ...fixed, id: item?.id });
      if (r.ok) onDone(item ? "updated" : "added");
      else setError(r.error);
    });
  };
  const remove = async () =>
    item &&
    (await confirmDialog({ title: `Delete “${item.name}”?`, message: "Articles keep their content but lose this link.", confirmLabel: "Delete", danger: true })) &&
    start(async () => {
      const r = await deleteEntityAction(kind, item.id);
      if (r.ok) onDone("deleted");
      else setError(r.error ?? "Could not delete.");
    });

  return (
    <form onSubmit={save} className="space-y-4 rounded-3xl bg-card shadow-card ring-1 ring-border/60 p-4">
      <h2 className="font-semibold">{item ? `Edit ${singular.toLowerCase()}` : `New ${singular.toLowerCase()}`}</h2>
      {item && <p className="-mt-2 text-xs text-muted">Changes show on every story linked to it.</p>}
      <Field label="Name" htmlFor="e-name"><Input id="e-name" required value={String(values.name)} onChange={(e) => set("name", e.target.value)} maxLength={80} /></Field>
      <Field label="URL" htmlFor="e-slug" hint={`${publicPrefix}${String(values.slug) || "(from the name)"}`}>
        <Input id="e-slug" value={String(values.slug)} onChange={(e) => set("slug", e.target.value)} placeholder="Generated from the name" />
      </Field>
      {fields.map((f) => {
        const id = `e-${f.name}`;
        if (f.type === "checkbox") return <Checkbox key={f.name} label={f.label} checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} />;
        return (
          <Field key={f.name} label={f.label} htmlFor={id} hint={f.hint}>
            {f.type === "textarea" ? (
              <Textarea id={id} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} rows={3} />
            ) : f.type === "select" ? (
              <Select id={id} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)}>
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            ) : f.type === "multiselect" ? (
              <MultiSelect options={(f.options ?? []).map((o) => ({ id: o.value, name: o.label }))} value={(values[f.name] as string[]) ?? []} onChange={(v) => set(f.name, v)} />
            ) : f.type === "media" ? (
              <div className="max-w-[200px]">
                <MediaField ratio={1} value={media[f.name]} onChange={(m) => (setMedia((s) => ({ ...s, [f.name]: m })), set(f.name, m?.id ?? null))} />
              </div>
            ) : (
              <Input id={id} type={f.type === "number" ? "number" : "text"} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} />
            )}
          </Field>
        );
      })}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{item ? "Update" : `Add ${singular.toLowerCase()}`}</Button>
        <Button type="button" variant="secondary" onClick={() => onDone()} disabled={pending}>Cancel</Button>
        {item && <Button type="button" variant="ghost" className="ml-auto text-danger" onClick={remove} disabled={pending}>Delete</Button>}
      </div>
    </form>
  );
}
