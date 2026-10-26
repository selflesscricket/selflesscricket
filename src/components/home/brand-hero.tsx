import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/branding/logo";
import { socialLinks } from "@/components/branding/social-icons";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import type { Settings } from "@/features/settings/queries";
import { cn, safeImageSrc, safeUrl } from "@/lib/utils";
import { CountUp, Reveal } from "./reveal";

type Content = Settings["content"];

/**
 * Moving outlined ticker text plus a slower tag strip. Text comes from settings. With `withPhoto`, the photo from
 * Website → Page text sits behind the words (the outlined letters stay readable on top); otherwise the badge is centred.
 */
export function BrandTicker({ content, withPhoto = false }: { content: Content; withPhoto?: boolean }) {
  const ticker = Array.from({ length: 4 }, () => content.tickerText || "SELFLESS CRICKET");
  const tags = content.tagStrip;
  const photo = withPhoto ? safeImageSrc(content.tickerImage) : null;
  return (
    <div className="relative pt-10 pb-4 sm:pt-14">
      <div className={cn("relative overflow-hidden", photo && "flex items-center justify-center")}>
        {photo && (
          <div className="relative h-[52vw] max-h-72 w-[52vw] max-w-72 sm:h-72 sm:w-72">
            <div className="absolute -inset-6 rounded-full bg-brand opacity-30 blur-3xl" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element -- small settings image (local file or Cloudinary) */}
            <img
              src={photo}
              alt=""
              width={400}
              height={400}
              fetchPriority="high"
              className="relative h-full w-full rounded-[2.25rem] object-cover ring-1 ring-white/15 [mask-image:radial-gradient(circle_at_50%_42%,black_55%,transparent_78%)]"
            />
          </div>
        )}
        <div className={cn("flex w-max animate-marquee whitespace-nowrap select-none", photo && "absolute top-1/2 left-0 -translate-y-1/2")} aria-hidden>
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i} className="text-outline-white px-6 font-display text-[17vw] leading-none font-extrabold tracking-tight sm:text-[7.5rem]">
              {t}
            </span>
          ))}
        </div>
        {!photo && (
          <div className="absolute inset-0 flex items-center justify-center">
            <LogoMark glow className="h-24 w-24 rounded-[26%] sm:h-32 sm:w-32" />
          </div>
        )}
      </div>

      {tags.length > 0 && (
      <div className="mt-6 overflow-hidden border-y border-white/10 bg-white/[0.03] py-2.5">
        <div className="flex w-max animate-[marquee_90s_linear_infinite_reverse] gap-8 text-xs font-bold tracking-[0.2em] whitespace-nowrap text-white/50 uppercase" aria-hidden>
          {[...tags, ...tags, ...tags, ...tags].map((t, i) => (
            <span key={i} className="flex items-center gap-8">
              {t} <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            </span>
          ))}
        </div>
      </div>
      )}
    </div>
  );
}

/**
 * The homepage opener, modelled on the old site: a moving outlined "SELFLESS CRICKET" ticker with the
 * badge centred on top, social links, and the About Us blurb — on an always-dark, cricket-patterned band.
 */
export function BrandHero({ social, content }: { social: Settings["social"]; content: Content }) {
  const socials = socialLinks(social);
  return (
    <section className="relative isolate overflow-hidden bg-ink text-white">
      <CricketPattern className="text-white opacity-[0.05]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand opacity-25 blur-[120px]" />

      <BrandTicker content={content} withPhoto />

      <div className="relative mx-auto max-w-3xl px-5 pt-8 pb-16 text-center sm:pb-20">
        {socials.length > 0 && (
          <Reveal className="mb-10 flex items-center justify-center gap-3">
            {socials.map(({ key, href, label, Icon }) => (
              <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-black transition hover:scale-110 hover:bg-brand hover:text-brand-fg">
                <Icon className="h-[18px] w-[18px]" />
              </a>
            ))}
          </Reveal>
        )}
        <Reveal>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand/15 px-3 py-1 text-[0.75rem] font-bold tracking-[0.2em] text-white uppercase ring-1 ring-brand/40">About us</p>
          {content.homeAbout && <p className="text-base leading-relaxed text-white/70 sm:text-lg">{content.homeAbout}</p>}
          <Link href="/about" className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:bg-brand hover:text-brand-fg">
            Read our full story <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

/** The platform's page, matched from its label ("X (Twitter)", "Instagram", "Threads", …) to the social links. */
function platformHref(label: string, social?: Settings["social"]): string | null {
  if (!social) return null;
  const l = label.toLowerCase();
  const key = (["instagram", "threads", "youtube", "facebook"] as const).find((k) => l.includes(k)) ?? (/\bx\b|twitter/.test(l) ? "x" : null);
  return key ? safeUrl(social[key]) : null;
}

export function Platforms({ about, social }: { about: Settings["about"]; social?: Settings["social"] }) {
  if (!about.platforms.length) return null;
  return (
    <section className="relative overflow-hidden bg-card py-16 sm:py-20">
      <CricketPattern className="text-fg opacity-[0.035]" size={260} />
      <div className="relative mx-auto max-w-5xl px-4">
        <Reveal className="mb-10 text-center">
          <p className="text-[0.75rem] font-bold tracking-[0.2em] text-brand-text uppercase">Our community</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Active across platforms</h2>
        </Reveal>
        <div className="grid grid-cols-3 gap-3 sm:gap-8">
          {about.platforms.map((p, i) => {
            const img = p.image;
            const href = platformHref(p.label, social);
            const body = (
              <>
                {img && (
                  // eslint-disable-next-line @next/next/no-img-element -- mockup image stored in Supabase Storage
                  <img src={img} alt={`Selfless Cricket on ${p.label}`} width={398} height={799} loading="lazy" className="h-auto w-full max-w-[220px] drop-shadow-2xl transition duration-500 group-hover:-translate-y-2 group-hover:rotate-1" />
                )}
                <p className="mt-3 text-center text-[0.75rem] font-bold text-muted group-hover:text-brand-text sm:text-sm">{p.label}</p>
              </>
            );
            return (
              <Reveal key={p.label} delay={i * 120} className="flex flex-col items-center">
                <CountUp value={p.value} className="text-outline mb-3 font-display text-2xl leading-none font-extrabold sm:text-6xl" />
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Selfless Cricket on ${p.label}`} className="group flex flex-col items-center">
                    {body}
                  </a>
                ) : (
                  <div className="group flex flex-col items-center">{body}</div>
                )}
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Stats({ about }: { about: Settings["about"] }) {
  if (!about.stats.length) return null;
  return (
    <section className="relative overflow-hidden bg-ink py-16 text-white sm:py-20">
      <CricketPattern className="text-white opacity-[0.04]" />
      <div className="relative mx-auto max-w-5xl px-4">
        <Reveal className="mb-10 text-center">
          <p className="text-[0.75rem] font-bold tracking-[0.2em] text-white/50 uppercase">By the numbers</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Stats &amp; growth</h2>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1">
          {about.stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 80}>
              <div className="group rounded-2xl bg-white/[0.04] p-5 text-center ring-1 ring-white/10 transition hover:-translate-y-1 hover:bg-white/[0.07] hover:ring-brand/50">
                <CountUp value={s.value} className="block font-display text-3xl font-extrabold tracking-tight sm:text-4xl" />
                <p className="mt-1.5 text-xs font-semibold tracking-wider text-white/50 uppercase">{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Partner logos come from settings (stored in Supabase Storage); a monogram is shown when there is none. */
export function Collaborators({ brands, title }: { brands: Settings["about"]["collaborators"]; title: string }) {
  if (!brands.length) return null;
  return (
    <section className="relative overflow-hidden bg-bg pt-14 pb-4 sm:pt-20 sm:pb-8">
      <div className="mx-auto max-w-4xl px-4 text-center">
        <Reveal>
          <p className="text-[0.75rem] font-bold tracking-[0.2em] text-brand-text uppercase">Partners</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
          <p className="mt-2 text-sm text-muted">Trusted by marketing teams of leading brands in sports and beyond.</p>
        </Reveal>
        <ul className="mt-10 grid grid-cols-3 gap-4 sm:grid-cols-6">
          {brands.map(({ name: n, logo }, i) => {
            return (
              <li key={n}>
                <Reveal delay={i * 70} className="group flex flex-col items-center gap-2.5">
                  <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-card shadow-card ring-1 ring-border transition duration-300 group-hover:-translate-y-1 group-hover:ring-brand sm:h-20 sm:w-20">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- small partner logo from storage
                      <img src={logo} alt={n} width={80} height={80} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="font-display text-xl font-extrabold text-brand-text">{n.slice(0, 2).toUpperCase()}</span>
                    )}
                  </span>
                  <span className="text-xs font-semibold text-muted">{n}</span>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
