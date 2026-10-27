import type { Settings } from "@/features/settings/queries";

/** The footer's "Information" pages. Their text is edited in Admin → Website → Page text. */
export const INFO_PAGES = [
  { key: "editorialPolicyBody", title: "Editorial Policy", href: "/editorial-policy", description: "How Selfless Cricket chooses, writes and edits its stories." },
  { key: "correctionsPolicyBody", title: "Corrections Policy", href: "/corrections-policy", description: "How Selfless Cricket corrects mistakes in its stories." },
  { key: "factCheckPolicyBody", title: "Fact Check Policy", href: "/fact-check-policy", description: "How Selfless Cricket checks facts before and after publishing." },
  { key: "disclaimerBody", title: "Disclaimer", href: "/disclaimer", description: "Important information about the content on Selfless Cricket." },
] as const satisfies readonly { key: keyof Settings["content"]; title: string; href: string; description: string }[];

export type InfoPage = (typeof INFO_PAGES)[number];
