import { COOKIE_CONSENT_KEY } from "@/lib/config";

export type Consent = "accepted" | "declined" | null;

const CHANGE = "cookie-consent-change";
const OPEN = "cookie-settings-open";

export function getConsent(): Consent {
  const v = localStorage.getItem(COOKIE_CONSENT_KEY);
  return v === "accepted" || v === "declined" ? v : null;
}

export function setConsent(value: "accepted" | "declined") {
  localStorage.setItem(COOKIE_CONSENT_KEY, value);
  window.dispatchEvent(new CustomEvent(CHANGE));
}

/** Calls back when the choice changes here or in another tab. Returns the unsubscribe function. */
export function onConsentChange(cb: (consent: Consent) => void) {
  const here = () => cb(getConsent());
  const other = (e: StorageEvent) => e.key === COOKIE_CONSENT_KEY && here();
  window.addEventListener(CHANGE, here);
  window.addEventListener("storage", other);
  return () => {
    window.removeEventListener(CHANGE, here);
    window.removeEventListener("storage", other);
  };
}

/** Shows the cookie banner again (footer "Cookie settings" link). */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN));
export const onOpenCookieSettings = (cb: () => void) => {
  window.addEventListener(OPEN, cb);
  return () => window.removeEventListener(OPEN, cb);
};
