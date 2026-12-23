"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSiteSettings } from "@/components/site-settings-provider";
import { newsletterTexts } from "@/lib/newsletter";

export function NewsletterForm() {
  const texts = newsletterTexts(useSiteSettings());
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Something went wrong. Please try again.");
        return;
      }
      setDone(true);
      setEmail("");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{texts.heading}</h3>
      {/* Always on the page, so screen readers announce the text when it appears */}
      <p className="text-sm text-muted-foreground" role="status">{done ? texts.success : ""}</p>
      {!done && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{texts.text}</p>
          <form onSubmit={onSubmit} className="flex gap-2">
            <Input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              aria-label="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
            <Button type="submit" disabled={loading}>
              {loading ? "Subscribing..." : "Subscribe"}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
