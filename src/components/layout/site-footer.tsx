import { ArrowUp, Mail, Scale } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/branding/logo";
import { socialLinks } from "@/components/branding/social-icons";
import type { Settings } from "@/features/settings/queries";
import { CricketPattern } from "./cricket-pattern";

type L = { href: string; label: string };

/** Always-dark footer, links grouped by purpose. */
export function SiteFooter({ social, categories, politics = [], content, navigation }: { social: Settings["social"]; categories: L[]; politics?: L[]; content: Settings["content"]; navigation: Settings["navigation"] }) {
  const socials = socialLinks(social);
  return (
    <footer className="relative mt-14 overflow-hidden bg-ink text-white sm:mt-16">
      <CricketPattern className="text-white opacity-[0.04]" />
      <div className="relative mx-auto max-w-7xl px-4 pt-10 pb-28 sm:px-6 sm:pt-12 lg:pb-10">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr] lg:gap-12">
          <div className="space-y-4">
            <Wordmark invert />
            {content.footerBlurb && <p className="max-w-sm text-sm leading-relaxed text-white/60">{content.footerBlurb}</p>}
            {socials.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {socials.map(({ key, href, label, Icon }) => (
                  <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07] text-white/80 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:bg-brand hover:text-brand-fg">
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
            {social.email && (
              <a href={`mailto:${social.email}`} className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 hover:text-white">
                <Mail className="h-4 w-4" /> {social.email}
              </a>
            )}
            {social.legalEmail && (
              <a href={`mailto:${social.legalEmail}`} className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 hover:text-white">
                <Scale className="h-4 w-4" /> <span><span className="text-white/50">Legal:</span> {social.legalEmail}</span>
              </a>
            )}
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {/* Link groups come from Admin → Website → Menus & links; categories are listed automatically. */}
            {navigation.footer.slice(0, 1).map((g) => <Col key={g.title} title={g.title} links={g.links.map((l) => ({ href: l.href, label: l.label }))} />)}
            <Col title="Cricket" links={categories} />
            <Col title="Politics" links={politics.length ? [...politics, { href: "/politics", label: "All Politics" }] : []} />
            {navigation.footer.slice(1).map((g) => <Col key={g.title} title={g.title} links={g.links.map((l) => ({ href: l.href, label: l.label }))} />)}
          </div>
        </div>
        <div className="mt-10 flex flex-col-reverse items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Selfless Cricket. All rights reserved.</p>
          <a href="#top" className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 font-semibold text-white/70 hover:text-white">
            <ArrowUp className="h-3.5 w-3.5" /> Back to top
          </a>
        </div>
      </div>
    </footer>
  );
}

function Col({ title, links }: { title: string; links: L[] }) {
  if (!links.length) return null;
  return (
    <div>
      <h2 className="mb-4 text-[0.75rem] font-bold tracking-[0.2em] text-white/40 uppercase">{title}</h2>
      <ul className="space-y-2.5 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-white/75 transition hover:text-white">{l.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
