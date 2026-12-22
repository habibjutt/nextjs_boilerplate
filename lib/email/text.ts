// Text rules for editable email wording: plain text, {{variable}}, **bold**, blank line = paragraph.
// Everything is HTML-escaped first, so nothing typed by an admin (or found in a user's name) becomes markup.

type Vars = Record<string, string>;

const VAR = /\{\{\s*(\w+)\s*\}\}/g;

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** One pass: {{key}} becomes its value, an unknown key becomes "". A value is never expanded again. */
export function expand(text: string, vars: Vars): string {
  return text.replace(VAR, (_m, key: string) => vars[key] ?? "");
}

const escapedVars = (vars: Vars): Vars => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, escapeHtml(v ?? "")]));

type HtmlOptions = {
  /** No <p> wrappers (for text inside a styled box): paragraphs are joined by a double <br>. */
  inline?: boolean;
  /** Variables whose value is ready made, safe HTML (for example a mailto link). */
  html?: Vars;
};

/** Paragraph text: escape, fill variables, **bold**, blank line = new paragraph, single newline = <br>. */
export function textToHtml(text: string, vars: Vars, opts: HtmlOptions = {}): string {
  const filled = expand(escapeHtml(text), { ...escapedVars(vars), ...opts.html }).replace(/\r\n?/g, "\n").trim();
  if (!filled) return "";
  const paragraphs = filled
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => p.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>"));
  return opts.inline ? paragraphs.join("<br><br>") : paragraphs.map((p) => `<p>${p}</p>`).join("");
}

/** One line for a heading or button: escaped, no bold, no paragraph tags. */
export function lineToHtml(text: string, vars: Vars): string {
  return expand(escapeHtml(text), escapedVars(vars)).replace(/\s*[\r\n]+\s*/g, " ").trim();
}

/** Subjects are plain text: values are not escaped, line breaks are removed (no header injection). */
export function lineToPlain(text: string, vars: Vars): string {
  return expand(text, vars).replace(/[\r\n]+/g, "").trim();
}

/** The variable names a text uses, each once, in order of first use. */
export function usedVariables(text: string): string[] {
  return [...new Set([...text.matchAll(VAR)].map((m) => m[1]))];
}
