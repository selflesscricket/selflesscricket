"use client";

import { X } from "lucide-react";
import { useId, useMemo, useState } from "react";

type Option = { id: string; name: string };

/** Searchable chip picker. With `creatable`, free text becomes a new value (used for tags). */
export function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "Search…",
  creatable = false,
}: {
  options: Option[];
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  creatable?: boolean;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const listId = useId();
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const matches = options.filter((o) => !value.includes(o.id) && o.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);

  const add = (id: string) => {
    if (!value.includes(id)) onChange([...value, id]);
    setQ("");
  };

  return (
    <div className="relative">
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card px-2 py-1.5 focus-within:border-brand">
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded bg-brand-soft px-2 py-0.5 text-sm text-brand-text">
            {byId.get(id)?.name ?? id}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== id))} aria-label={`Remove ${byId.get(id)?.name ?? id}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={q}
          onChange={(e) => (setQ(e.target.value), setOpen(true))}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              if (matches[0]) add(matches[0].id);
              else if (creatable && q.trim()) add(q.trim());
            }
            if (e.key === "Backspace" && !q && value.length) onChange(value.slice(0, -1));
          }}
          placeholder={value.length ? "" : placeholder}
          className="min-w-24 flex-1 bg-transparent py-0.5 text-sm outline-none"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
        />
      </div>
      {open && (matches.length > 0 || (creatable && q.trim())) && (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-lg">
          {matches.map((o) => (
            <li key={o.id}>
              <button type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => add(o.id)} className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-surface">
                {o.name}
              </button>
            </li>
          ))}
          {creatable && q.trim() && !options.some((o) => o.name.toLowerCase() === q.trim().toLowerCase()) && (
            <li>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(q.trim())} className="block w-full rounded px-2 py-1.5 text-left text-sm text-brand-text hover:bg-surface">
                Add “{q.trim()}”
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
