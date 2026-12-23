// App configuration from environment variables
const isOff = (v: string | undefined) => v === "false"

export const appConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "SaaS App",
  description: process.env.NEXT_PUBLIC_APP_DESCRIPTION || "A production-ready SaaS boilerplate",
  url: (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, ""),
  // Sender address for all outgoing email. EMAIL_FROM is canonical; SMTP_FROM_EMAIL kept for older setups.
  emailFrom: process.env.EMAIL_FROM || process.env.SMTP_FROM_EMAIL,
  supportEmail: process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || "support@example.com",
  company: {
    name: process.env.NEXT_PUBLIC_COMPANY_NAME || process.env.NEXT_PUBLIC_APP_NAME || "SaaS App",
    address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "Remote-first company",
    twitter: process.env.NEXT_PUBLIC_TWITTER_URL,
    github: process.env.NEXT_PUBLIC_GITHUB_URL,
    linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL,
  },
  // Every optional module is switched here. Server-side values are read at runtime;
  // NEXT_PUBLIC_* ones are frozen into the client bundle at build time.
  features: {
    blog: !isOff(process.env.FEATURE_BLOG),
    organizations: !isOff(process.env.FEATURE_ORGANIZATIONS),
    apiKeys: !isOff(process.env.FEATURE_API_KEYS),
    twoFactor: !isOff(process.env.NEXT_PUBLIC_ENABLE_TWO_FACTOR),
    emailVerification: !isOff(process.env.NEXT_PUBLIC_ENABLE_EMAIL_VERIFICATION),
    // On when a secret key is set, unless NEXT_PUBLIC_ENABLE_STRIPE="false"
    stripe: !!process.env.STRIPE_SECRET_KEY && !isOff(process.env.NEXT_PUBLIC_ENABLE_STRIPE),
    // Server-side only: pages pass this to client components (NEXT_PUBLIC_* would be frozen at build time)
    googleAuth: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    analytics: !!(
      process.env.NEXT_PUBLIC_POSTHOG_KEY ||
      process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
      process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN
    ),
    // PostHog and GA4 set cookies, so they need the banner. Plausible has none.
    consentRequired: !!(process.env.NEXT_PUBLIC_POSTHOG_KEY || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
  },
} as const

export const COOKIE_CONSENT_KEY = "cookie-consent"
