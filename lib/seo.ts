import { appConfig } from "@/lib/config";
import { getSiteSettings, socialLinks, type SiteSettings } from "@/lib/site-settings";
import type { Metadata } from "next";

const baseUrl = appConfig.url;

// ─── Reusable metadata builder ──────────────────────────────────────────────
type PageSeoOptions = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
  ogType?: "website" | "article";
  ogImage?: string;
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  tags?: string[];
  /** Brand for og:site_name. seoMeta fills it from the admin Company Name. */
  siteName?: string;
};

const brandName = (s: Partial<SiteSettings>) => s.companyName || appConfig.company.name;
const splitKeywords = (s: string) => s.split(",").map((k) => k.trim()).filter(Boolean);
/** Meta description from HTML text (a post without an excerpt): tags removed, cut at a word near 160 characters. */
export const descriptionFromHtml = (html: string, max = 160): string => {
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, "") + "…";
};

// The generated social preview (app/opengraph-image.tsx), used when no page or admin image is set.
const DEFAULT_OG_IMAGE = `${baseUrl}/opengraph-image`;

export const buildMetadata = ({
  title,
  description,
  path,
  keywords = [],
  noIndex = false,
  ogType = "website",
  ogImage,
  publishedTime,
  modifiedTime,
  authors,
  tags,
  siteName = appConfig.name,
}: PageSeoOptions): Metadata => {
  const url = `${baseUrl}${path}`;

  return {
    title,
    description,
    ...(keywords.length && { keywords }),
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName,
      type: ogType,
      locale: "en_US",
      ...(ogImage && { images: [{ url: ogImage, width: 1200, height: 630, alt: title }] }),
      ...(publishedTime && { publishedTime }),
      ...(modifiedTime && { modifiedTime }),
      ...(authors && { authors }),
      ...(tags?.length && { tags }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage && { images: [ogImage] }),
    },
    ...(noIndex && {
      robots: { index: false, follow: false },
    }),
  };
};

// Async wrapper for pages. Admin settings fill what the page does not set itself:
// Open Graph Image URL (else the generated preview), Keywords (before the page's own) and Company Name (og:site_name).
export const seoMeta = async (options: PageSeoOptions): Promise<Metadata> => {
  const s = await getSiteSettings();
  return buildMetadata({
    ...options,
    ogImage: options.ogImage || s.ogImage || DEFAULT_OG_IMAGE,
    keywords: [...new Set([...splitKeywords(s.siteKeywords), ...(options.keywords ?? [])])],
    siteName: brandName(s),
  });
};

// ─── JSON-LD Schema Generators ──────────────────────────────────────────────

export const organizationSchema = (settings: Partial<SiteSettings> = {}) => {
  const fromSettings = socialLinks(settings).map((l) => l.url);
  const sameAs = fromSettings.length
    ? fromSettings
    : [appConfig.company.twitter, appConfig.company.github, appConfig.company.linkedin].filter(Boolean);

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: brandName(settings),
    url: baseUrl,
    logo: `${baseUrl}/logo.svg`,
    ...(settings.address || settings.city || settings.country
      ? {
          address: {
            "@type": "PostalAddress",
            ...(settings.address && { streetAddress: settings.address }),
            ...(settings.city && { addressLocality: settings.city }),
            ...(settings.state && { addressRegion: settings.state }),
            ...(settings.zipCode && { postalCode: settings.zipCode }),
            ...(settings.country && { addressCountry: settings.country }),
          },
        }
      : {}),
    contactPoint: {
      "@type": "ContactPoint",
      email: settings.email || appConfig.supportEmail,
      ...(settings.phone && { telephone: settings.phone }),
      contactType: "customer support",
    },
    ...(sameAs.length > 0 && { sameAs }),
  };
};

export const webSiteSchema = (settings: Partial<SiteSettings> = {}) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: brandName(settings),
  url: baseUrl,
  description: settings.siteDescription || appConfig.description,
  publisher: { "@type": "Organization", name: brandName(settings) },
});

export const webPageSchema = (name: string, description: string, path: string) => ({
  "@context": "https://schema.org",
  "@type": "WebPage",
  name,
  description,
  url: `${baseUrl}${path}`,
  isPartOf: { "@type": "WebSite", url: baseUrl },
  publisher: { "@type": "Organization", name: appConfig.company.name },
});

export const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: `${baseUrl}${item.path}`,
  })),
});

export const faqSchema = (items: { question: string; answer: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
});

export const articleSchema = (article: {
  title: string;
  description: string;
  slug: string;
  authorName?: string;
  image?: string;
  publishedAt: string;
  modifiedAt?: string;
}) => ({
  "@context": "https://schema.org",
  "@type": "Article",
  headline: article.title,
  description: article.description,
  url: `${baseUrl}/blog/${article.slug}`,
  mainEntityOfPage: `${baseUrl}/blog/${article.slug}`,
  ...(article.image && { image: [article.image] }),
  datePublished: article.publishedAt,
  ...(article.modifiedAt && { dateModified: article.modifiedAt }),
  author: {
    "@type": "Person",
    name: article.authorName ?? appConfig.company.name,
  },
  publisher: {
    "@type": "Organization",
    name: appConfig.company.name,
    logo: { "@type": "ImageObject", url: `${baseUrl}/logo.svg` },
  },
  isPartOf: { "@type": "WebSite", url: baseUrl },
});

export const softwareAppSchema = (settings: Partial<SiteSettings> = {}) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: brandName(settings),
  description: settings.siteDescription || appConfig.description,
  url: baseUrl,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
});
