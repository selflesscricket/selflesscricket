import type { Settings } from "@/features/settings/queries";
import { safeUrl } from "@/lib/utils";

type IconProps = { className?: string };
const svg = (path: React.ReactNode, viewBox = "0 0 24 24") =>
  function Icon({ className = "h-4 w-4" }: IconProps) {
    return (
      <svg viewBox={viewBox} className={className} fill="currentColor" aria-hidden>
        {path}
      </svg>
    );
  };

export const XIcon = svg(<path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />);
export const InstagramIcon = svg(
  <path d="M12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4Zm0 7.75a3.05 3.05 0 1 1 0-6.1 3.05 3.05 0 0 1 0 6.1ZM17.98 7.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM21.1 8.2c-.07-1.46-.4-2.76-1.48-3.83C18.55 3.3 17.25 2.97 15.8 2.9c-1.5-.09-6.1-.09-7.6 0-1.45.07-2.75.4-3.83 1.47S2.97 6.75 2.9 8.2c-.09 1.5-.09 6.1 0 7.6.07 1.46.4 2.76 1.47 3.83 1.08 1.07 2.38 1.4 3.83 1.47 1.5.09 6.1.09 7.6 0 1.46-.07 2.76-.4 3.83-1.47 1.07-1.07 1.4-2.37 1.48-3.83.08-1.5.08-6.1 0-7.6Zm-2 9.2a3.1 3.1 0 0 1-1.75 1.75c-1.21.48-4.08.37-5.4.37-1.33 0-4.2.1-5.4-.37a3.1 3.1 0 0 1-1.75-1.75c-.48-1.2-.37-4.08-.37-5.4 0-1.32-.1-4.2.37-5.4A3.1 3.1 0 0 1 6.55 4.85C7.76 4.37 10.63 4.48 11.95 4.48c1.33 0 4.2-.1 5.4.37a3.1 3.1 0 0 1 1.75 1.75c.48 1.21.37 4.08.37 5.4 0 1.32.11 4.2-.37 5.4Z" />,
);
// The old site showed Threads as a bold "@"; kept for consistency.
export const ThreadsIcon = svg(
  <text x="12" y="17.5" textAnchor="middle" fontSize="19" fontWeight="800" fontFamily="system-ui, sans-serif">
    @
  </text>,
);
export const YouTubeIcon = svg(<path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2C.5 9.1.5 12 .5 12s0 2.9.5 4.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-4.8.5-4.8s0-2.9-.5-4.8ZM9.7 15.1V8.9l5.8 3.1-5.8 3.1Z" />);
export const FacebookIcon = svg(<path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.9v3h2.6V21h3Z" />);
export const WhatsAppIcon = svg(
  <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3 2.4 1 2.9.8 3.4.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3ZM12 21.5c-1.7 0-3.4-.5-4.8-1.3l-.3-.2-3.6.9 1-3.5-.2-.4A9.5 9.5 0 1 1 12 21.5ZM12 .5A11.5 11.5 0 0 0 2.1 17.8L.5 23.5l5.8-1.5A11.5 11.5 0 1 0 12 .5Z" />,
);

export const TelegramIcon = svg(
  <path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 2.9c.9-.3 1.7.2 1.4 1.4Z" />,
);

/** Every social profile the site can show (footer, header menu, homepage, About, Contact). Empty links are hidden. */
export const SOCIALS: { key: keyof Settings["social"]["show"]; label: string; Icon: (p: IconProps) => React.JSX.Element }[] = [
  { key: "facebook", label: "Facebook", Icon: FacebookIcon },
  { key: "instagram", label: "Instagram", Icon: InstagramIcon },
  { key: "threads", label: "Threads", Icon: ThreadsIcon },
  { key: "x", label: "X", Icon: XIcon },
  { key: "youtube", label: "YouTube", Icon: YouTubeIcon },
  { key: "whatsapp", label: "WhatsApp", Icon: WhatsAppIcon },
  { key: "telegram", label: "Telegram", Icon: TelegramIcon },
];

/** The social links the site shows: saved, valid, and switched on under Social & contact links. */
export function socialLinks(social: Settings["social"]) {
  return SOCIALS.filter((s) => social.show?.[s.key] !== false)
    .map((s) => ({ ...s, href: safeUrl(social[s.key]) }))
    .filter((s): s is typeof s & { href: string } => Boolean(s.href));
}
