import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Staging and preview deployments must never be indexed.
  const production = process.env.SITE_ENV === "production";
  return {
    rules: production ? [{ userAgent: "*", allow: "/", disallow: ["/api/", "/search", "/go/"] }] : [{ userAgent: "*", disallow: "/" }],
    sitemap: production ? absoluteUrl("/sitemap.xml") : undefined,
  };
}
