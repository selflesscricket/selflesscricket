/**
 * Short addresses such as instagram.selflesscricket.com. Each forwards (via next.config.ts and /go/[network]) to the
 * link saved under Admin → Website → Social & contact links. Each name is also a key of the "social" setting.
 */
export const SOCIAL_SUBDOMAINS = ["x", "instagram", "threads", "youtube", "facebook", "whatsapp", "telegram"] as const;

export type SocialSubdomain = (typeof SOCIAL_SUBDOMAINS)[number];

export const isSocialSubdomain = (v: string): v is SocialSubdomain => (SOCIAL_SUBDOMAINS as readonly string[]).includes(v);
