import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { appConfig } from "@/lib/config";
import { isFeatureOn } from "@/lib/features";

// Rendered per request so new blog posts show up without a rebuild
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = appConfig.url;

  // Fetch published blog posts for dynamic sitemap entries
  let blogEntries: MetadataRoute.Sitemap = [];
  try {
    const posts = !(await isFeatureOn("blog")) ? [] : await prisma.blog.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    blogEntries = posts.map((post) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt ?? post.createdAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));
  } catch (error) {
    // Keep serving the static pages if the DB is down, but do not hide the failure
    console.error("[sitemap] Failed to load blog posts:", error);
  }

  return [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    // Only list /blog when there is something to read
    ...(blogEntries.length
      ? [{ url: `${baseUrl}/blog`, changeFrequency: "daily" as const, priority: 0.9 }]
      : []),
    {
      url: `${baseUrl}/signup`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    ...["pricing", "about", "changelog"].map((p) => ({
      url: `${baseUrl}/${p}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    {
      url: `${baseUrl}/cookies`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    ...blogEntries,
  ];
}
