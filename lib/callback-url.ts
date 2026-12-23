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
  const safe = safeCallbackUrl(returnTo);
  return safe ? `/login?callbackUrl=${encodeURIComponent(safe)}` : "/login";
}
