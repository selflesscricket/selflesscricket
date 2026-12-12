import { ArrowUpRight, Mail, Scale } from "lucide-react";
import { socialLinks } from "@/components/branding/social-icons";
import type { Settings } from "@/features/settings/queries";

const handle = (url: string) => {
  // WhatsApp channel and chat links end in an ID or phone number, not a name.
  if (/whatsapp\.com|wa\.me/i.test(url)) return "Join our channel";
  return `@${url.replace(/\/$/, "").split("/").pop()?.replace(/^@/, "")}`;
};

export function ContactDetails({ social }: { social: Settings["social"] }) {
  const socials = socialLinks(social);
  const row = "group flex items-center gap-3 px-4 py-3 transition hover:bg-surface";
  const icon = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface transition group-hover:bg-brand group-hover:text-brand-fg";
  return (
    <aside className="min-w-0">
      <h2 className="mb-3 font-display text-lg font-extrabold">Reach us directly</h2>
      <ul className="overflow-hidden rounded-3xl bg-card shadow-card ring-1 ring-border/60">
        {social.email && (
          <li className="border-b border-border">
            <a href={`mailto:${social.email}`} className={row}>
              <span className={`${icon} bg-brand/12 text-brand-text`}>
                <Mail className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">Email us</span>
                <span className="block truncate text-sm text-muted">{social.email}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-subtle group-hover:text-brand-text" />
            </a>
          </li>
        )}
        {social.legalEmail && (
          <li className="border-b border-border">
            <a href={`mailto:${social.legalEmail}`} className={row}>
              <span className={`${icon} bg-brand/12 text-brand-text`}>
                <Scale className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">Legal queries</span>
                <span className="block truncate text-sm text-muted">{social.legalEmail}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-subtle group-hover:text-brand-text" />
            </a>
          </li>
        )}
        {socials.map(({ key, href, label, Icon }) => (
          <li key={key} className="border-b border-border last:border-0">
            <a href={href} target="_blank" rel="noopener noreferrer" className={row}>
              <span className={icon}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{label}</span>
                <span className="block truncate text-sm text-muted">{handle(href)}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-subtle group-hover:text-brand-text" />
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
