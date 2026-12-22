// Helpers for the email tests: reduce an email to what a reader sees, so layout changes do not matter.
import { appConfig } from "@/lib/config";

/** App specific words become placeholders, so the snapshots do not depend on the local .env. */
function neutral(s: string): string {
  return s
    .split(appConfig.description).join("{DESC}")
    .split(appConfig.supportEmail).join("{SUPPORT}")
    .split(appConfig.url).join("{URL}")
    .split(appConfig.name).join("{APP}");
}

/** The visible text (tags, style block and extra whitespace removed) and the sorted link list. */
export function snapshot(html: string, subject: string): { subject: string; text: string; links: string[] } {
  const body = html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<title>[\s\S]*?<\/title>/gi, "");
  const text = body
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  const links = [...html.matchAll(/href="([^"]*)"/g)].map((m) => neutral(m[1])).sort();
  return { subject: neutral(subject), text: neutral(text), links };
}
