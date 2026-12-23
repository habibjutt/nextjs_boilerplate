// The shape of one email in the registry. Wording is data (parts), layout and links stay in the html function.

/**
 * One editable text. `line` is a single line (no bold), `text` is paragraphs, `box` is paragraphs
 * for the inside of a styled box (no <p> wrappers). Everything except `optional` parts must be non empty.
 */
export interface PartDef {
  key: string;
  label: string;
  kind: "line" | "text" | "box";
  default: string;
  optional?: boolean;
}

/** A {{variable}} an admin may use, with a sample value for the preview. */
export interface VarDef {
  key: string;
  description: string;
  sample: string;
}

// `any`: the registry holds defs for different data types in one list.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface EmailDef<D = any> {
  key: string;
  name: string;
  group: "Sign-in and account" | "Billing" | "Other";
  trigger: string;
  recipient: string;
  /** Required emails (login codes, security links) can never be switched off. */
  required: boolean;
  /** Marketing emails are skipped for users who opted out, and carry an unsubscribe link. Everything else is transactional. */
  marketing?: boolean;
  variables: VarDef[];
  /** Always includes `subject` and `heading`. */
  parts: PartDef[];
  /** Values for {{variables}}; always has name, appName, appUrl and supportEmail. */
  vars(data: D): Record<string, string>;
  /** Full HTML. `t` holds each part already turned into safe HTML. */
  html(t: Record<string, string>, data: D): string;
  sample: D;
}
