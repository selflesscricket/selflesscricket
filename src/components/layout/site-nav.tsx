"use client";

import { ChevronDown, Compass, Flame, Home, Info, Landmark, LayoutGrid, Mail, Menu, Search, Star, Trophy, User, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/branding/logo";
import { SOCIALS } from "@/components/branding/social-icons";
import { cn } from "@/lib/utils";
import { Portal, useScrollLock } from "./portal";
import { SearchOverlay } from "./search-overlay";
import { ThemeSwitch, ThemeToggle } from "./theme-toggle";

type NavLink = { href: string; label: string };
type Social = { href: string; label: string; key: string };

/** Icons for menu links, matched by where the link goes; links themselves come from settings. */
function iconFor(href: string) {
  if (href.startsWith("/player")) return User;
  if (href.startsWith("/team")) return Users;
  if (href.startsWith("/tournament")) return Trophy;
  if (href.startsWith("/best")) return Star;
  if (href.startsWith("/about")) return Info;
  if (href.startsWith("/politics")) return Landmark;
  if (href.startsWith("/contact")) return Mail;
  if (href.includes("trending")) return Flame;
  return Compass;
}

export function SiteNav({ categories, socials, browse: browseLinks, headerLinks }: { categories: NavLink[]; socials: Social[]; browse: NavLink[]; headerLinks: NavLink[] }) {
  // Politics is always first under Browse; its page lists the Politics categories and stories.
  const browse = [{ href: "/politics", label: "Politics" }, ...browseLinks.filter((b) => b.href !== "/politics")];
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState<"categories" | "browse" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeSearch = useCallback(() => setSearch(false), []);

  useEffect(() => {
    setDrawer(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
      if (e.key === "Escape") setMenu(null);
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const pill = (on: boolean) =>
    cn("inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-sm font-semibold transition", on ? "bg-fg text-bg" : "text-muted hover:bg-surface hover:text-fg");

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/80 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/65">
        <div className="relative mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-6 lg:h-16">
          <button type="button" onClick={() => setDrawer(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface lg:hidden" aria-label="Open menu" aria-expanded={drawer}>
            <Menu className="h-5 w-5" />
          </button>

          {/* Centered on phones (like the old site), left-aligned on desktop. */}
          <Link href="/" aria-label="Selfless Cricket home" className="absolute left-1/2 -translate-x-1/2 lg:static lg:translate-x-0">
            <Wordmark size="sm" className="lg:hidden" />
            <Wordmark className="hidden lg:inline-flex" />
          </Link>

          <nav aria-label="Main" className="ml-8 hidden items-center gap-1 lg:flex" ref={menuRef}>
            <Link href="/" className={pill(active("/"))}>Home</Link>
            <div className="relative">
              <button type="button" className={pill(menu === "categories" || active("/category") || active("/blog"))} aria-expanded={menu === "categories"} onClick={() => setMenu((m) => (m === "categories" ? null : "categories"))}>
                Categories <ChevronDown className={cn("h-4 w-4 transition", menu === "categories" && "rotate-180")} />
              </button>
              {menu === "categories" && (
                <div className="absolute top-full left-0 mt-3 w-[460px] animate-pop rounded-2xl border border-border bg-card p-2 shadow-card">
                  <div className="grid grid-cols-2 gap-1">
                    {categories.map((c) => (
                      <Link key={c.href} href={c.href} className="rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface hover:text-brand-text">{c.label}</Link>
                    ))}
                  </div>
                  <Link href="/blog" className="mt-1 flex items-center justify-center rounded-xl bg-surface py-2.5 text-sm font-semibold text-brand-text">All categories</Link>
                </div>
              )}
            </div>
            <div className="relative">
              <button type="button" className={pill(menu === "browse" || browse.some((b) => active(b.href)))} aria-expanded={menu === "browse"} onClick={() => setMenu((m) => (m === "browse" ? null : "browse"))}>
                Browse <ChevronDown className={cn("h-4 w-4 transition", menu === "browse" && "rotate-180")} />
              </button>
              {menu === "browse" && (
                <div className="absolute top-full left-0 mt-3 w-60 animate-pop rounded-2xl border border-border bg-card p-2 shadow-card">
                  {browse.map((b) => {
                    const Icon = iconFor(b.href);
                    return (
                      <Link key={b.href} href={b.href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface hover:text-brand-text">
                        <Icon className="h-4 w-4 text-subtle" /> {b.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
            {headerLinks.map((l) => (
              <Link key={l.href} href={l.href} className={pill(active(l.href))}>{l.label}</Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={() => setSearch(true)} className="hidden h-10 w-56 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm text-subtle transition hover:border-fg/25 lg:inline-flex">
              <Search className="h-4 w-4" /> Search stories…
              <kbd className="ml-auto rounded-md border border-border px-1.5 py-0.5 font-sans text-[0.7rem]">Ctrl K</kbd>
            </button>
            <button type="button" onClick={() => setSearch(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface lg:hidden" aria-label="Search">
              <Search className="h-5 w-5" />
            </button>
            <ThemeToggle className="hidden lg:inline-flex" />
          </div>
        </div>
      </header>

      <BottomTabs active={active} onSearch={() => setSearch(true)} onMenu={() => setDrawer(true)} />
      <Drawer open={drawer} onClose={() => setDrawer(false)} categories={categories} socials={socials} browse={browse} headerLinks={headerLinks} active={active} />
      <SearchOverlay open={search} onClose={closeSearch} categories={categories} />
    </>
  );
}

function Drawer({
  open,
  onClose,
  categories,
  socials,
  browse,
  headerLinks,
  active,
}: {
  open: boolean;
  onClose: () => void;
  categories: NavLink[];
  socials: Social[];
  browse: NavLink[];
  headerLinks: NavLink[];
  active: (h: string) => boolean;
}) {
  useScrollLock(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;

  const main = [
    { href: "/", label: "Home", icon: Home },
    { href: "/search?sort=trending", label: "Trending", icon: Flame },
    { href: "/blog", label: "All categories", icon: LayoutGrid },
    ...headerLinks.map((l) => ({ ...l, icon: iconFor(l.href) })),
  ];
  return (
    <Portal>
      <div className="fixed inset-0 z-[55] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
        <button type="button" aria-label="Close menu" onClick={onClose} className="absolute inset-0 animate-[fade-up_0.2s_ease-out] bg-black/50 backdrop-blur-sm" />
        <aside className="absolute inset-y-0 left-0 flex w-[86vw] max-w-sm animate-slide-in flex-col bg-bg shadow-2xl">
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <Wordmark size="sm" />
            <button type="button" onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Mobile">
            <ul className="space-y-1">
              {main.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={onClose} className={cn("flex items-center gap-3 rounded-2xl px-4 py-3 text-[0.95rem] font-semibold", active(l.href) ? "bg-brand text-brand-fg" : "hover:bg-surface")}>
                    <l.icon className="h-5 w-5" /> {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            {categories.length > 0 && (
              <section>
                <p className="mb-2 px-4 text-[0.75rem] font-bold tracking-widest text-subtle uppercase">Categories</p>
                <div className="grid grid-cols-2 gap-2 px-1">
                  {categories.map((c) => (
                    <Link key={c.href} href={c.href} onClick={onClose} className={cn("rounded-2xl border px-3 py-3 text-sm font-semibold leading-tight", active(c.href) ? "border-brand bg-brand-soft text-brand-text" : "border-border bg-card")}>
                      {c.label}
                    </Link>
                  ))}
                </div>
              </section>
            )}
            <section>
              <p className="mb-2 px-4 text-[0.75rem] font-bold tracking-widest text-subtle uppercase">Browse</p>
              <ul className="space-y-1">
                {browse.map((b) => {
                  const Icon = iconFor(b.href);
                  return (
                    <li key={b.href}>
                      <Link href={b.href} onClick={onClose} className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold hover:bg-surface">
                        <Icon className="h-4 w-4 text-subtle" /> {b.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          </nav>
          <div className="space-y-4 border-t border-border px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {socials.length > 0 && (
              <div>
                <p className="mb-2.5 text-[0.75rem] font-bold tracking-widest text-subtle uppercase">Follow us</p>
                <div className="flex flex-wrap gap-2">
                  {socials.map((s) => {
                    const Icon = SOCIALS.find((x) => x.key === s.key)?.Icon;
                    return Icon ? (
                      <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-fg transition hover:bg-brand hover:text-brand-fg">
                        <Icon className="h-[18px] w-[18px]" />
                      </a>
                    ) : null;
                  })}
                </div>
              </div>
            )}
            <ThemeSwitch />
          </div>
        </aside>
      </div>
    </Portal>
  );
}

function BottomTabs({ active, onSearch, onMenu }: { active: (h: string) => boolean; onSearch: () => void; onMenu: () => void }) {
  const item = "group flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[0.7rem] font-semibold transition hover:bg-surface active:scale-95";
  const on = "text-brand-text";
  const off = "text-subtle hover:text-fg";
  return (
    <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 transform-gpu border-t border-border/70 bg-bg pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.25)] [backface-visibility:hidden] lg:hidden">
      <div className="mx-auto flex h-16 max-w-md items-stretch px-2">
        <Link href="/" className={cn(item, active("/") ? on : off)}>
          <Home className="h-[22px] w-[22px]" /> Home
        </Link>
        <Link href="/blog" className={cn(item, active("/blog") || active("/category") ? on : off)}>
          <LayoutGrid className="h-[22px] w-[22px]" /> Explore
        </Link>
        <button type="button" onClick={onSearch} className={cn(item, "text-fg hover:bg-transparent")} aria-label="Search">
          <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-brand-fg shadow-[0_8px_24px_-6px_var(--brand)] transition group-hover:scale-105 group-hover:brightness-110">
            <Search className="h-5 w-5" />
          </span>
          Search
        </button>
        <Link href="/search?sort=trending" className={cn(item, active("/search") ? on : off)}>
          <Flame className="h-[22px] w-[22px]" /> Trending
        </Link>
        <button type="button" onClick={onMenu} className={cn(item, off)}>
          <Menu className="h-[22px] w-[22px]" /> Menu
        </button>
      </div>
    </nav>
  );
}
