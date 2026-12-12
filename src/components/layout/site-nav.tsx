"use client";

import { ChevronDown, Compass, Flame, Home, Info, Landmark, LayoutGrid, Mail, Menu, Search, Trophy, X } from "lucide-react";
import Link from "@/components/ui/site-link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/branding/logo";
import { SOCIALS } from "@/components/branding/social-icons";
import type { ResolvedMenu } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Portal, useScrollLock } from "./portal";
import { SearchOverlay } from "./search-overlay";
import { ThemeSwitch, ThemeToggle } from "./theme-toggle";

type NavLink = { href: string; label: string; type?: "cricket" | "politics" };
type Social = { href: string; label: string; key: string };

/** One icon per menu: cricket (trophy), politics (parliament), browse (compass). */
const MENU_ICONS: Record<ResolvedMenu["id"], typeof Home> = { cricket: Trophy, politics: Landmark, browse: Compass };

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

/**
 * Header: Home · Cricket ▾ · Politics ▾ · Browse ▾ · About · Contact, plus search and theme. Dropdowns open on hover
 * (mouse), click or tap, and keyboard (Enter/Space, Escape to close). Phones get the same menus in the side drawer.
 */
export function SiteNav({ menus, categories, socials }: { menus: ResolvedMenu[]; categories: NavLink[]; socials: Social[] }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState<ResolvedMenu["id"] | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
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
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const active = (href: string) => {
    const path = href.split("?")[0];
    return path === "/" ? pathname === "/" : pathname.startsWith(path);
  };
  const menuActive = (m: ResolvedMenu) => m.items.some((i) => active(i.href));
  const pill = (on: boolean) =>
    cn("inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-sm font-semibold transition", focusRing, on ? "bg-fg text-bg" : "text-muted hover:bg-surface hover:text-fg");

  // Mouse: open on hover with a short grace period so moving into the panel doesn't close it.
  const hoverOpen = (id: ResolvedMenu["id"]) => {
    clearTimeout(hoverTimer.current);
    setMenu(id);
  };
  const hoverClose = () => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setMenu(null), 160);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/80 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/65">
        <div className="relative mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-6 lg:h-16">
          <button type="button" onClick={() => setDrawer(true)} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface lg:hidden", focusRing)} aria-label="Open menu" aria-expanded={drawer}>
            <Menu className="h-5 w-5" />
          </button>

          {/* Centered on phones (like the old site), left-aligned on desktop. */}
          <Link href="/" aria-label="Selfless Cricket home" className={cn("absolute left-1/2 -translate-x-1/2 rounded-lg lg:static lg:translate-x-0", focusRing)}>
            <Wordmark size="sm" className="lg:hidden" />
            <Wordmark className="hidden lg:inline-flex" />
          </Link>

          <nav aria-label="Main" className="ml-6 hidden items-center gap-0.5 lg:flex xl:ml-8 xl:gap-1" ref={navRef}>
            <Link href="/" className={pill(active("/"))}>Home</Link>
            {menus.map((m) => (
              <div key={m.id} className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && hoverOpen(m.id)} onPointerLeave={(e) => e.pointerType === "mouse" && hoverClose()}>
                <button
                  type="button"
                  className={pill(menu === m.id || menuActive(m))}
                  aria-expanded={menu === m.id}
                  aria-haspopup="true"
                  aria-controls={`menu-${m.id}`}
                  onClick={() => setMenu((x) => (x === m.id ? null : m.id))}
                >
                  {m.label} <ChevronDown className={cn("h-4 w-4 transition", menu === m.id && "rotate-180")} />
                </button>
                {menu === m.id && (
                  // pt-3 bridges the gap under the button, so the mouse can move into the panel without it closing.
                  <div id={`menu-${m.id}`} className="absolute top-full left-0 z-50 pt-3">
                    <ul className="w-60 animate-pop rounded-2xl border border-border bg-card p-1.5 shadow-card">
                      {m.items.map((i, n) => (
                        <li key={i.href}>
                          <Link
                            href={i.href}
                            className={cn(
                              "block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-surface hover:text-brand-text",
                              focusRing,
                              active(i.href) && "text-brand-text",
                              // "All Cricket" / "All Politics" stand out at the top of their menu.
                              n === 0 && m.id !== "browse" && "mb-1 bg-surface",
                            )}
                          >
                            {i.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
            <Link href="/about" className={pill(active("/about"))}>About</Link>
            <Link href="/contact" className={pill(active("/contact"))}>Contact</Link>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={() => setSearch(true)} className={cn("hidden h-10 w-48 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm text-subtle transition hover:border-fg/25 xl:inline-flex xl:w-56", focusRing)}>
              <Search className="h-4 w-4" /> Search stories…
              <kbd className="ml-auto rounded-md border border-border px-1.5 py-0.5 font-sans text-[0.7rem]">Ctrl K</kbd>
            </button>
            <button type="button" onClick={() => setSearch(true)} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface xl:hidden", focusRing)} aria-label="Search">
              <Search className="h-5 w-5" />
            </button>
            <ThemeToggle className="hidden lg:inline-flex" />
          </div>
        </div>
      </header>

      <BottomTabs active={active} onSearch={() => setSearch(true)} onMenu={() => setDrawer(true)} />
      <Drawer open={drawer} onClose={() => setDrawer(false)} menus={menus} socials={socials} active={active} />
      <SearchOverlay open={search} onClose={closeSearch} categories={categories} />
    </>
  );
}

function Drawer({ open, onClose, menus, socials, active }: { open: boolean; onClose: () => void; menus: ResolvedMenu[]; socials: Social[]; active: (h: string) => boolean }) {
  // Tap a menu to expand it; the one containing the current page starts open.
  const [expanded, setExpanded] = useState<ResolvedMenu["id"] | null>(null);
  useScrollLock(open);
  useEffect(() => {
    if (!open) return;
    setExpanded(menus.find((m) => m.items.some((i) => active(i.href)))?.id ?? null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the drawer opens
  }, [open, onClose]);
  if (!open) return null;

  const row = (on: boolean) => cn("flex items-center gap-3 rounded-2xl px-4 py-3 text-[0.95rem] font-semibold", focusRing, on ? "bg-brand text-brand-fg" : "hover:bg-surface");
  return (
    <Portal>
      <div className="fixed inset-0 z-[55] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
        <button type="button" aria-label="Close menu" onClick={onClose} className="absolute inset-0 animate-[fade-up_0.2s_ease-out] bg-black/50 backdrop-blur-sm" />
        <aside className="absolute inset-y-0 left-0 flex w-[86vw] max-w-sm animate-slide-in flex-col bg-bg shadow-2xl">
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <Wordmark size="sm" />
            <button type="button" onClick={onClose} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface", focusRing)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Mobile">
            <Link href="/" onClick={onClose} className={row(active("/"))}>
              <Home className="h-5 w-5" /> Home
            </Link>
            {menus.map((m) => {
              const isOpen = expanded === m.id;
              return (
                <div key={m.id}>
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : m.id)}
                    aria-expanded={isOpen}
                    aria-controls={`drawer-${m.id}`}
                    className={cn(row(false), "w-full justify-between")}
                  >
                    <span className="flex items-center gap-3">
                      {(() => {
                        const Icon = MENU_ICONS[m.id];
                        return <Icon className="h-5 w-5" />;
                      })()}{" "}
                      {m.label}
                    </span>
                    <ChevronDown className={cn("h-5 w-5 text-subtle transition", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <ul id={`drawer-${m.id}`} className="mt-1 mb-2 ml-6 space-y-0.5 border-l border-border pl-3">
                      {m.items.map((i) => (
                        <li key={i.href}>
                          <Link href={i.href} onClick={onClose} className={cn("block rounded-xl px-3 py-2.5 text-sm font-semibold", focusRing, active(i.href) ? "bg-brand-soft text-brand-text" : "hover:bg-surface")}>
                            {i.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            <Link href="/about" onClick={onClose} className={row(active("/about"))}>
              <Info className="h-5 w-5" /> About
            </Link>
            <Link href="/contact" onClick={onClose} className={row(active("/contact"))}>
              <Mail className="h-5 w-5" /> Contact
            </Link>
          </nav>
          <div className="space-y-4 border-t border-border px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {socials.length > 0 && (
              <div>
                <p className="mb-2.5 text-[0.75rem] font-bold tracking-widest text-subtle uppercase">Follow us</p>
                <div className="flex flex-wrap gap-2">
                  {socials.map((s) => {
                    const Icon = SOCIALS.find((x) => x.key === s.key)?.Icon;
                    return Icon ? (
                      <a key={s.key} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className={cn("inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-fg transition hover:bg-brand hover:text-brand-fg", focusRing)}>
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
