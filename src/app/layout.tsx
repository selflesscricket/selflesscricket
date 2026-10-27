import type { Metadata, Viewport } from "next";
import { StaleBuildGuard } from "@/components/layout/stale-build-guard";
import { ConfirmHost } from "@/components/ui/confirm";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { NavProgress } from "@/components/layout/nav-progress";
import { getSettingsSafe } from "@/features/settings/queries";
import { DEFAULT_SHARE_IMAGE, siteUrl } from "@/lib/seo";
import { themeCss } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["500", "600", "700", "800"] });

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSettingsSafe();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${seo.siteTitle} | Cricket & Politics News`, template: `%s | ${seo.titleSuffix}` },
    description: seo.description,
    applicationName: seo.siteTitle,
    openGraph: { type: "website", siteName: seo.siteTitle, locale: "en_IN", images: [seo.defaultImage ? { url: seo.defaultImage } : { ...DEFAULT_SHARE_IMAGE, alt: seo.siteTitle }] },
    twitter: { card: "summary_large_image", site: seo.twitterHandle, creator: seo.twitterHandle, images: [seo.defaultImage ?? DEFAULT_SHARE_IMAGE.url] },
    alternates: { types: { "application/rss+xml": "/feed.xml" } },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f9" },
    { media: "(prefers-color-scheme: dark)", color: "#06080c" },
  ],
};

// Runs before first paint so there is no flash of the wrong theme. Same storage key and default
// (dark unless the device prefers light) as the old site.
const themeScript = `(function(){try{var t=localStorage.getItem('selflesscricket-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { appearance } = await getSettingsSafe();
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* Story images and videos come from Cloudinary: open that connection while the page is still loading. */}
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <style id="brand-theme" dangerouslySetInnerHTML={{ __html: themeCss(appearance.primary) }} />
      </head>
      <body className="min-h-dvh antialiased">
        <Suspense>
          <NavProgress />
        </Suspense>
        {children}
        <ConfirmHost />
        <StaleBuildGuard />
      </body>
    </html>
  );
}
