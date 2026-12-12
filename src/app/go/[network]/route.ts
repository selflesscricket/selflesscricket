import { NextResponse } from "next/server";
import { getSettings } from "@/features/settings/queries";
import { absoluteUrl } from "@/lib/seo";
import { isSocialSubdomain } from "@/lib/social-subdomains";
import { safeUrl } from "@/lib/utils";

/**
 * Forwards a short address (instagram.selflesscricket.com → /go/instagram) to the profile link saved in the panel.
 * Unknown or empty links go to the homepage. Temporary (302) redirects, so changing a link in the panel takes effect
 * right away; the answer is cached at Netlify's edge and cleared whenever settings are saved.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ network: string }> }) {
  const { network } = await params;
  const { social } = await getSettings();
  const target = isSocialSubdomain(network) ? safeUrl(social[network]) : null;
  return NextResponse.redirect(target ?? absoluteUrl("/"), {
    status: 302,
    headers: {
      "cache-control": "public, max-age=300",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=86400",
      "Netlify-Cache-Tag": "pages",
      "X-Robots-Tag": "noindex",
    },
  });
}
