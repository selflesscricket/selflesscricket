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
};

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
              <Input
                id={`s-${f.name}`}
                type={f.type === "url" ? "url" : f.type === "email" ? "email" : "text"}
                value={String(get(value, f.name) ?? "")}
                placeholder={f.placeholder}
                onChange={(e) => setValue((v) => setPath(v, f.name, e.target.value))}
              />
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
