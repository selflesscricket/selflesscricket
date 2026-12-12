import type { NextConfig } from "next";
import { SOCIAL_SUBDOMAINS } from "./src/lib/social-subdomains";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

/**
 * Content-Security-Policy covering what the site actually loads: its own scripts (plus Next.js's inline
 * bootstrap and the theme script, hence 'unsafe-inline' for scripts), X embeds, Cloudinary media and uploads,
 * and Google AdSense when enabled. Shipped as Report-Only first: violations show in the browser console
 * without breaking anything. After checking the live site's console, rename the header to
 * "Content-Security-Policy" to enforce it.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://platform.twitter.com https://cdn.syndication.twimg.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.googletagservices.com https://*.adtrafficquality.google",
  "style-src 'self' 'unsafe-inline' https://platform.twitter.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https://res.cloudinary.com https://video.twimg.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.cloudinary.com https://cdn.syndication.twimg.com https://*.google.com https://*.googlesyndication.com https://*.doubleclick.net https://*.adtrafficquality.google",
  "frame-src https://platform.twitter.com https://syndication.twitter.com https://*.doubleclick.net https://*.googlesyndication.com https://*.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Lets phones on the same Wi-Fi load the dev server (comma-separated IPs in DEV_ORIGINS).
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "192.168.204.242").split(",").map((s) => s.trim()).filter(Boolean),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "pbs.twimg.com" },
    ],
  },
  experimental: {
    serverActions: { bodySizeLimit: "11mb" },
    // Pages already visited (or prefetched) open instantly from the browser for a while instead of waiting on the
    // server. Likes, comments and view counts load live on every visit, so they stay accurate.
    staleTimes: { dynamic: 30, static: 300 },
  },
  // Short addresses (instagram.selflesscricket.com and so on): any path on those subdomains goes to /go/<network> on
  // the main domain, which forwards to the link saved in the panel. Each subdomain needs a DNS record and a Netlify
  // domain alias.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: `(?<network>${SOCIAL_SUBDOMAINS.join("|")})\\.selflesscricket\\.com` }],
        destination: "https://selflesscricket.com/go/:network",
        permanent: false,
      },
    ];
  },
  // Browsers request /favicon.ico on their own; serve the generated brand icon.
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon" }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: [...securityHeaders, { key: "Content-Security-Policy-Report-Only", value: csp }] },
      // Public pages: cached at Netlify's edge for an hour (then refreshed in the background) and purged by tag on every
      // save (src/lib/cdn.ts). Only the query parameters pages actually read are part of the key (the reader filters,
      // ?page=, ?q= and the contact form's ?type=), so tracking tags such as ?fbclid= and ?utm_source= are served from
      // the cache instead of rebuilding the page. The header part of the key matches the Next.js runtime's, so page HTML
      // and in-app navigation data never get mixed up.
      {
        source: "/((?!sc-control|admin|page-not-found|api|_next|icon|apple-icon|brand|favicon|go/).*)",
        headers: [
          { key: "Netlify-CDN-Cache-Control", value: "public, durable, s-maxage=3600, stale-while-revalidate=604800" },
          { key: "Netlify-Cache-Tag", value: "pages" },
          {
            key: "Netlify-Vary",
            value: "query=q|type|format|period|read|sort|page,header=x-nextjs-data|next-router-prefetch|next-router-segment-prefetch|next-router-state-tree|next-url|rsc|accept-encoding,cookie=__prerender_bypass|__next_preview_data",
          },
        ],
      },
      {
        source: "/sc-control/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
