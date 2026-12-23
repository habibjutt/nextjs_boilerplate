import { z } from "zod";

// No server imports: used by the API route and by the footer form.
export const newsletterEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const NEWSLETTER_DEFAULTS = {
  heading: "Stay in the loop",
  text: "Product news and updates. No spam.",
  success: "Thanks! You are subscribed.",
} as const;

type NewsletterSettings = Partial<Record<"newsletterHeading" | "newsletterText" | "newsletterSuccess", string>>;

/** Admin texts from Settings, or the defaults when a text is empty. */
export function newsletterTexts(s: NewsletterSettings): { heading: string; text: string; success: string } {
  return {
    heading: s.newsletterHeading?.trim() || NEWSLETTER_DEFAULTS.heading,
    text: s.newsletterText?.trim() || NEWSLETTER_DEFAULTS.text,
    success: s.newsletterSuccess?.trim() || NEWSLETTER_DEFAULTS.success,
  };
}
