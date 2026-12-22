import type { MetadataRoute } from "next";
import { appConfig } from "@/lib/config";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = appConfig.url;
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Route groups like (protected) are not in the URL, so list the real private paths
        disallow: [
          "/api/", "/dashboard", "/billing", "/profile", "/payment", "/users", "/roles",
          "/permissions", "/settings", "/blogs", "/organizations", "/account", "/logs", "/enquiries",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
