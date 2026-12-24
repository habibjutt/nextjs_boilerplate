/**
 * Where to send someone after they log in. Only a path inside this app is allowed,
 * so a crafted ?callbackUrl= can never turn the login page into an open redirect.
 */
export function safeCallbackUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith("/") || url.startsWith("//")) return null;
  if (/[\\\u0000-\u001f]/.test(url)) return null; // backslash or control character (browsers treat "/\" like "//")
  if (/^\/(login|signup)(?:[/?#]|$)/.test(url)) return null; // would loop back to the form
  return url;
}

/** The login page URL that returns the visitor to `returnTo` after sign in. */
export function loginPath(returnTo: string | null | undefined): string {
  return withCallbackUrl("/login", returnTo);
}

/** Adds ?callbackUrl= to a page of the login, sign up and verification flow, so the visitor still ends up at `returnTo`. */
export function withCallbackUrl(path: string, returnTo: string | null | undefined): string {
  const safe = safeCallbackUrl(returnTo);
  return safe ? `${path}${path.includes("?") ? "&" : "?"}callbackUrl=${encodeURIComponent(safe)}` : path;
}
