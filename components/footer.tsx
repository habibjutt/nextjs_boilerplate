"use client";

import Link from "next/link";
import { appConfig } from "@/lib/config";
import { useSiteSettings } from "@/components/site-settings-provider";
import { socialLinks } from "@/lib/site-settings-shared";
import { openCookieSettings } from "@/lib/cookie-consent";
import { NewsletterForm } from "@/components/newsletter-form";
import { useFeatures } from "@/components/features-provider";

export function Footer() {
  const currentYear = new Date().getFullYear();
  const settings = useSiteSettings();
  const socials = socialLinks(settings);
  const { newsletter } = useFeatures();

  const footerLinks = {
    product: [
      { href: "/pricing", label: "Pricing" },
      { href: "/changelog", label: "Changelog" },
      { href: "/contact", label: "Contact" },
    ],
    legal: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/cookies", label: "Cookie Policy" },
    ],
    company: [
      { href: "/about", label: "About" },
      { href: "/login", label: "Sign In" },
      { href: "/signup", label: "Sign Up" },
    ],
  };

  return (
    <footer className="border-t">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="md:col-span-1">
            <Link href="/" className="font-bold text-lg tracking-tight">
              {appConfig.name}
            </Link>
            <p className="mt-3 text-sm text-muted-foreground max-w-xs leading-relaxed">
              {appConfig.description}
            </p>
          </div>

          {/* Product */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Product</h3>
            <ul className="space-y-2.5">
              {footerLinks.product.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Account</h3>
            <ul className="space-y-2.5">
              {footerLinks.company.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">Legal</h3>
            <ul className="space-y-2.5">
              {footerLinks.legal.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              {appConfig.features.consentRequired && (
                <li>
                  <button
                    type="button"
                    onClick={openCookieSettings}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Cookie settings
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        {newsletter && (
          <div className="mt-10 border-t pt-8">
            <NewsletterForm />
          </div>
        )}

        <div className="mt-10 border-t pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground whitespace-pre-line">
            {settings.footerText ||
              `\u00A9 ${currentYear} ${settings.companyName || appConfig.name}. All rights reserved.`}
          </p>
          {socials.length > 0 && (
            <ul className="flex flex-wrap items-center justify-center gap-4">
              {socials.map(({ label, url }) => (
                <li key={label}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            Built with Next.js
          </p>
        </div>
      </div>
    </footer>
  );
}
