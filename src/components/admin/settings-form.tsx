"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { saveSettingAction } from "@/features/settings/actions";
import type { Settings, SettingsKey } from "@/features/settings/queries";

export type SettingsField = {
  /** Dot path inside the setting value, e.g. "slots.home". */
  name: string;
  label: string;
  type?: "text" | "url" | "email" | "textarea" | "checkbox";
  hint?: string;
  placeholder?: string;
  /** An on/off switch shown beside the input, stored at this dot path (e.g. "show.x"). Missing counts as on. */
  toggle?: { name: string; label: string };
};

/** On/off switch. `checked` false shows it off; anything else (including unset) shows it on. */
function Switch({ checked, label, onChange }: { checked: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-sm font-medium text-muted"
    >
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-brand" : "bg-border"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
      <span className="w-7 text-left">{checked ? "On" : "Off"}</span>
    </button>
  );
}

type Value = Record<string, unknown>;

const get = (obj: Value, path: string): unknown => path.split(".").reduce<unknown>((o, k) => (o as Value | undefined)?.[k], obj);
function setPath(obj: Value, path: string, v: unknown): Value {
  const [head, ...rest] = path.split(".");
  return { ...obj, [head]: rest.length ? setPath((obj[head] as Value) ?? {}, rest.join("."), v) : v };
}

export function SettingsForm<K extends SettingsKey>({ settingKey, initial, fields }: { settingKey: K; initial: Settings[K]; fields: SettingsField[] }) {
  const [value, setValue] = useState<Value>(initial as unknown as Value);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Tracks only the save itself. A transition would also wait for the page refresh the save triggers (it clears the
  // whole site's cache), which can take a while or not settle, leaving the button greyed out after a finished save.
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const r = await saveSettingAction(settingKey, value as unknown as Settings[K]);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error ?? "Could not save." });
    } catch {
      setMessage({ ok: false, text: "Could not save. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {fields.map((f) =>
        f.type === "checkbox" ? (
          <div key={f.name}>
            <Checkbox label={f.label} checked={Boolean(get(value, f.name))} onChange={(e) => setValue((v) => setPath(v, f.name, e.target.checked))} />
            {f.hint && <p className="mt-2 text-xs text-muted">{f.hint}</p>}
          </div>
        ) : (
          <Field key={f.name} label={f.label} htmlFor={`s-${f.name}`} hint={f.hint}>
            {f.type === "textarea" ? (
              <Textarea id={`s-${f.name}`} value={String(get(value, f.name) ?? "")} onChange={(e) => setValue((v) => setPath(v, f.name, e.target.value))} rows={3} />
            ) : (
              <div className="flex items-center gap-3">
                <Input
                  id={`s-${f.name}`}
                  className="min-w-0 flex-1"
                  type={f.type === "url" ? "url" : f.type === "email" ? "email" : "text"}
                  value={String(get(value, f.name) ?? "")}
                  placeholder={f.placeholder}
                  onChange={(e) => setValue((v) => setPath(v, f.name, e.target.value))}
                />
                {f.toggle && (
                  <Switch
                    checked={get(value, f.toggle.name) !== false}
                    label={f.toggle.label}
                    onChange={(on) => setValue((v) => setPath(v, f.toggle!.name, on))}
                  />
                )}
              </div>
            )}
          </Field>
        ),
      )}
      {message && <p className={`text-sm ${message.ok ? "text-success" : "text-danger"}`} role="status">{message.text}</p>}
      <div>
        <Button type="submit" disabled={pending}>Save</Button>
      </div>
    </form>
  );
}
