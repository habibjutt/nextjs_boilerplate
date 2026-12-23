// Cloudflare Turnstile: a free captcha for the contact form.
// Off unless both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set, so the boilerplate works without it.
// Both are read at runtime on the server, so they can change without a rebuild.

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The public site key to show the widget, or null when the captcha is switched off. */
export function turnstileSiteKey(): string | null {
  return process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY ? process.env.TURNSTILE_SITE_KEY : null;
}

/** True only when Cloudflare confirms the token. A missing token or an unreachable Cloudflare counts as not verified. */
export async function verifyTurnstile(
  token: string | undefined,
  ip: string | null,
  deps: { secret?: string; fetcher?: typeof fetch } = {},
): Promise<boolean> {
  const secret = deps.secret ?? process.env.TURNSTILE_SECRET_KEY;
  if (!token || !secret) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await (deps.fetcher ?? fetch)(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return false;
    return (await res.json()).success === true;
  } catch {
    return false;
  }
}
