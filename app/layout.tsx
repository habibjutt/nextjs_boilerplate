import type { Metadata } from "next";
import { Outfit, DM_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { CookieConsent } from "@/components/cookie-consent";
import { PostHogConsent } from "@/components/posthog-provider";
import { Analytics } from "@/components/analytics";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteSettingsProvider } from "@/components/site-settings-provider";
import { FeaturesProvider } from "@/components/features-provider";
import { isStripeEnabled } from "@/lib/payments/stripe/config";
import { appConfig } from "@/lib/config";
import { getSiteSettings } from "@/lib/site-settings";
import { getFeatures } from "@/lib/features";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const siteUrl = appConfig.url;

const DEFAULT_TITLE = `${appConfig.name} — Launch Your SaaS Faster`;
const DEFAULT_DESCRIPTION =
  "Ship your SaaS in days, not months. Production-ready Next.js starter with authentication, Stripe payments, admin dashboard, blog CMS, RBAC, and 50+ components.";
const DEFAULT_KEYWORDS = [
  "SaaS",
  "Next.js",
  "boilerplate",
  "starter kit",
  "TypeScript",
  "authentication",
  "Stripe",
  "admin dashboard",
  "React",
  "Tailwind CSS",
  "Prisma",
  "shadcn/ui",
  "RBAC",
];

// Admin Settings (Meta Tags + Company Name) override these defaults when filled in.
export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  const title = s.siteTitle || DEFAULT_TITLE;
  const description = s.siteDescription || DEFAULT_DESCRIPTION;
  const keywords = s.siteKeywords
    ? s.siteKeywords.split(",").map((k) => k.trim()).filter(Boolean)
    : DEFAULT_KEYWORDS;
  const company = s.companyName || appConfig.company.name;
  const image = s.ogImage
    ? { url: s.ogImage, width: 1200, height: 630, alt: title }
    : { url: `${siteUrl}/logo.svg`, width: 512, height: 512, alt: `${appConfig.name} Logo` };

  return {
    title: {
      default: title,
      template: `%s | ${company}`,
    },
    description,
    keywords,
    authors: [{ name: company, url: siteUrl }],
    creator: company,
    publisher: company,
    metadataBase: new URL(siteUrl),
    openGraph: {
      type: "website",
      locale: "en_US",
      url: siteUrl,
      title,
      description,
      siteName: appConfig.name,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSiteSettings();
  const features = await getFeatures();

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${outfit.variable} ${dmMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SiteSettingsProvider settings={settings}>
            <FeaturesProvider features={{ billing: isStripeEnabled, blog: features.blog, newsletter: features.newsletter, organizations: features.organizations }}>
              <PostHogConsent />
              {children}
              <Toaster />
              {appConfig.features.consentRequired && <CookieConsent />}
              <Analytics />
            </FeaturesProvider>
          </SiteSettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
