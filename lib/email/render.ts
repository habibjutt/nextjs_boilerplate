import { escapeHtml, lineToHtml, lineToPlain, textToHtml, usedVariables } from "./text";
import { getEmailDef } from "./registry";
import type { EmailDef, PartDef } from "./types";

const MAX_LINE = 150;
const MAX_TEXT = 2000;

function checkPart(def: EmailDef, part: PartDef, value: string): string | null {
  if (typeof value !== "string") return "Must be text";
  if (!value.trim()) return part.optional ? null : "Cannot be empty";
  if (value.length > (part.kind === "line" ? MAX_LINE : MAX_TEXT)) return `Too long (max ${part.kind === "line" ? MAX_LINE : MAX_TEXT} characters)`;
  const declared = new Set(def.variables.map((v) => v.key));
  const unknown = usedVariables(value).filter((v) => !declared.has(v));
  return unknown.length ? `Unknown variable: ${unknown.map((v) => `{{${v}}}`).join(", ")}` : null;
}

/** Checks edited texts against the email's parts and variables. Keys of `errors` are part keys. */
export function validateParts(def: EmailDef, parts: Record<string, string>): { ok: true } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(parts)) {
    const part = def.parts.find((p) => p.key === key);
    const error = part ? checkPart(def, part, value) : "Unknown part";
    if (error) errors[key] = error;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true };
}

/** Pure: no database. An override that does not validate is ignored (default text) and logged. */
export function renderEmail(key: string, data: unknown, overrides: Record<string, string> = {}): { subject: string; html: string } {
  const def = getEmailDef(key);
  if (!def) throw new Error(`Unknown email: ${key}`);

  const bad = validateParts(def, overrides);
  const errors = bad.ok ? {} : bad.errors;
  for (const [part, error] of Object.entries(errors)) console.warn(`[email] ignoring edit of ${key}.${part}: ${error}`);

  const vars = def.vars(data);
  // In paragraphs the support address is a mailto link; in subjects and lines it stays plain text.
  const html = { supportEmail: `<a href="mailto:${escapeHtml(vars.supportEmail)}" style="color: #3b82f6;">${escapeHtml(vars.supportEmail)}</a>` };

  const t: Record<string, string> = {};
  let subject = "";
  for (const part of def.parts) {
    const text = overrides[part.key] !== undefined && !errors[part.key] ? overrides[part.key] : part.default;
    if (part.key === "subject") subject = lineToPlain(text, vars);
    t[part.key] =
      part.kind === "line" ? lineToHtml(text, vars) : textToHtml(text, vars, { inline: part.kind === "box", html });
  }
  return { subject, html: def.html(t, data) };
}
