import type { Metadata } from "next";
import type { ArticleFull } from "@/types/content";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** The brand share card (logo and follower counts) shown when a page without its own picture is shared. */
export const DEFAULT_SHARE_IMAGE = { url: "/brand/share.jpg", width: 1200, height: 630, type: "image/jpeg" };
export const SITE_NAME = "Selfless Cricket";

export function absoluteUrl(path: string): string {
  return path.startsWith("http") ? path : `${siteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function pageMetadata({
  title,
  description,
  path,
  image,
  noindex,
}: {
  title: string;
  description?: string | null;
  path: string;
  image?: string | null;
  noindex?: boolean;
}): Metadata {
  // A page's openGraph/twitter replace the site-wide ones, so the defaults (brand share card, large preview) are
  // repeated here; otherwise shared links show no picture.
  const shareImage = image ?? absoluteUrl(DEFAULT_SHARE_IMAGE.url);
  return {
    title,
    description: description ?? undefined,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_IN",
      title,
      description: description ?? undefined,
      url: absoluteUrl(path),
      images: [image ? { url: image } : { ...DEFAULT_SHARE_IMAGE, url: shareImage, alt: SITE_NAME }],
    },
    twitter: { card: "summary_large_image", title, description: description ?? undefined, images: [shareImage] },
    robots: noindex ? { index: false, follow: true } : undefined,
  };
}

/** Serializes JSON-LD safely for a <script> tag (escapes "</" to prevent breaking out). */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function organizationLd(name: string, sameAs: string[]) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url: siteUrl(),
    logo: absoluteUrl("/brand/logo-512.png"),
    sameAs: sameAs.filter(Boolean),
  };
}

export function articleLd(a: ArticleFull, siteName: string) {
  const image = a.social?.url ?? a.hero?.url;
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title.slice(0, 110),
    description: a.seo_description ?? a.summary ?? undefined,
    image: image ? [image] : undefined,
    datePublished: a.published_at,
    dateModified: a.updated_at,
    author: [{ "@type": "Organization", name: a.author_name, url: siteUrl() }],
    publisher: { "@type": "Organization", name: siteName, logo: { "@type": "ImageObject", url: absoluteUrl("/brand/logo-512.png") } },
    mainEntityOfPage: absoluteUrl(`/posts/${a.slug}`),
    articleSection: a.category?.name,
    isBasedOn: a.source_url ?? undefined,
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}
