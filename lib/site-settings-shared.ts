// No server imports here: safe to use from client components.

// Every key the admin Settings page saves. Keep in sync with app/(protected)/(admin)/settings/page.tsx.
export const SETTING_KEYS = [
  "siteTitle", "siteDescription", "siteKeywords", "ogImage",
  "facebook", "twitter", "instagram", "linkedin", "youtube", "tiktok",
  "companyName", "email", "phone", "address", "city", "state", "zipCode", "country",
  "businessHours", "googleMapsUrl", "whatsappNumber", "footerText",
  "newsletterHeading", "newsletterText", "newsletterSuccess",
] as const;

export type SiteSettings = Record<(typeof SETTING_KEYS)[number], string>;

// Social links come from an admin-typed field: only allow http(s) so a `javascript:` URL can never be rendered.
export function socialLinks(s: Partial<SiteSettings>) {
  return (
    [
      ["Facebook", s.facebook],
      ["Twitter / X", s.twitter],
      ["Instagram", s.instagram],
      ["LinkedIn", s.linkedin],
      ["YouTube", s.youtube],
      ["TikTok", s.tiktok],
    ] as const
  ).flatMap(([label, url]) => (url && /^https?:\/\//i.test(url) ? [{ label, url }] : []));
}
