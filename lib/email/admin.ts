// What the admin screens need, without a session so it can be tested. The server actions wrap this.
import { EMAILS, getEmailDef } from "./registry";
import { getRow, listRows, saveRow } from "./store";
import { renderEmail, validateParts } from "./render";
import type { PartDef, VarDef } from "./types";

export type EmailInfo = { key: string; name: string; group: string; trigger: string; recipient: string; required: boolean; enabled: boolean };
export type EmailListItem = EmailInfo & { edited: boolean };
export type EmailDetail = EmailInfo & {
  parts: (Pick<PartDef, "key" | "label" | "kind" | "default" | "optional"> & { value: string })[];
  variables: VarDef[];
};

export async function listEmailsForAdmin(): Promise<EmailListItem[]> {
  const rows = await listRows();
  return EMAILS.map((d) => {
    const row = rows.get(d.key);
    return {
      key: d.key, name: d.name, group: d.group, trigger: d.trigger, recipient: d.recipient, required: d.required,
      // A required email is always on, whatever an old row says.
      enabled: d.required || (row?.enabled ?? true),
      edited: Object.keys(row?.overrides ?? {}).length > 0,
    };
  });
}

export async function getEmailForAdmin(key: string): Promise<EmailDetail | null> {
  const def = getEmailDef(key);
  if (!def) return null;
  const row = await getRow(key);
  return {
    key: def.key, name: def.name, group: def.group, trigger: def.trigger, recipient: def.recipient, required: def.required,
    enabled: def.required || row.enabled,
    parts: def.parts.map((p) => ({ key: p.key, label: p.label, kind: p.kind, default: p.default, optional: p.optional, value: row.overrides[p.key] ?? p.default })),
    variables: def.variables,
  };
}

export type EditResult = { ok: true } | { ok: false; error: string; errors?: Record<string, string> };

/** Saves the switch and/or the edited texts. A text equal to its default is not stored. */
export async function applyEmailEdit(key: string, input: { enabled?: boolean; overrides?: Record<string, string> }, userId: string): Promise<EditResult> {
  const def = getEmailDef(key);
  if (!def) return { ok: false, error: "Unknown email" };
  if (input.enabled === false && def.required) return { ok: false, error: "This email is required and cannot be switched off" };

  let overrides: Record<string, string> | undefined;
  if (input.overrides) {
    const checked = validateParts(def, input.overrides);
    if (!checked.ok) {
      const label = (k: string) => def.parts.find((p) => p.key === k)?.label ?? k;
      return { ok: false, error: Object.entries(checked.errors).map(([k, m]) => `${label(k)}: ${m}`).join(". "), errors: checked.errors };
    }
    overrides = Object.fromEntries(Object.entries(input.overrides).filter(([k, v]) => v !== def.parts.find((p) => p.key === k)?.default));
  }

  await saveRow(key, { enabled: input.enabled, overrides }, userId);
  return { ok: true };
}

/** The email with the sample data and the given texts. A text that does not validate shows its default and is reported in `errors`. */
export function previewEmail(key: string, parts: Record<string, string>): { subject: string; html: string; errors?: Record<string, string> } {
  const def = getEmailDef(key);
  if (!def) throw new Error(`Unknown email: ${key}`);
  const checked = validateParts(def, parts);
  const errors = checked.ok ? undefined : checked.errors;
  const valid = Object.fromEntries(Object.entries(parts).filter(([k]) => !errors?.[k]));
  return { ...renderEmail(key, def.sample, valid), ...(errors && { errors }) };
}
