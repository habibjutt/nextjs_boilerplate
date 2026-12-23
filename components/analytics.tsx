"use client";

import { useEffect } from "react";
import Script from "next/script";
import { COOKIE_CONSENT_KEY } from "@/lib/config";
import { onConsentChange } from "@/lib/cookie-consent";

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const PLAUSIBLE_DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const grant = (consent: string | null) =>
  window.gtag?.("consent", "update", { analytics_storage: consent === "accepted" ? "granted" : "denied" });

/**
 * Google Analytics 4 (Consent Mode v2: everything denied until the visitor accepts) and Plausible
 * (no cookies, so no consent needed). Each one loads only when its env var is set.
 */
export function Analytics() {
  useEffect(() => {
    if (!GA_ID) return;
    return onConsentChange(grant);
  }, []);

  return (
    <>
      {GA_ID && (
        <>
          <Script id="ga-init" strategy="afterInteractive">{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
            if (localStorage.getItem(${JSON.stringify(COOKIE_CONSENT_KEY)}) === 'accepted') gtag('consent', 'update', { analytics_storage: 'granted' });
            gtag('js', new Date());
            gtag('config', ${JSON.stringify(GA_ID)});
          `}</Script>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`} strategy="afterInteractive" />
        </>
      )}
      {PLAUSIBLE_DOMAIN && (
        <Script defer data-domain={PLAUSIBLE_DOMAIN} src="https://plausible.io/js/script.js" strategy="afterInteractive" />
      )}
    </>
  );
}
