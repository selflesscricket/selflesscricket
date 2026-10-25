import type { Metadata } from "next";
import type { ArticleFull } from "@/types/content";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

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
  return {
    title,
    description: description ?? undefined,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: { title, description: description ?? undefined, url: absoluteUrl(path), images: image ? [{ url: image }] : undefined },
    twitter: { title, description: description ?? undefined, images: image ? [image] : undefined },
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
