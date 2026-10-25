"use client";

import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PenSquare,
  Settings,
  Globe,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/branding/logo";
import { XGlyph } from "./x-glyph";
import { Portal } from "@/components/layout/portal";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { signOutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/sc-control", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/sc-control/articles", label: "Articles", icon: FileText },
  { href: "/sc-control/articles/new", label: "Create Article", icon: PenSquare, exact: true },
  { href: "/sc-control/import-x", label: "Post from X", icon: XGlyph },
  { href: "/sc-control/comments", label: "Comments", icon: MessageSquare, badge: "comments" as const },
  { href: "/sc-control/media", label: "Media", icon: ImageIcon },
  { href: "/sc-control/website", label: "Website", icon: Globe },
  { href: "/sc-control/inquiries", label: "Inquiries", icon: Inbox, badge: "inquiries" as const },
  { href: "/sc-control/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  admin,
  badges,
  children,
}: {
  admin: { email: string; name: string | null; role: string };
  badges: { comments: number; inquiries: number };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const isActive = (item: (typeof NAV)[number]) => {
    if (item.exact) return pathname === item.href;
    // "Articles" should not light up while on "Create Article".
    if (item.href === "/sc-control/articles" && pathname === "/sc-control/articles/new") return false;
    return pathname.startsWith(item.href);
  };

  const sidebar = (
    <nav aria-label="Admin" className="flex h-full flex-col bg-ink text-white">
      <div className="flex h-16 items-center gap-3 px-5">
        <LogoMark className="h-9 w-9" />
        <span className="leading-tight">
          <span className="block font-display text-sm font-extrabold tracking-tight">SELFLESS <span className="text-white/45">CRICKET</span></span>
          <span className="block text-[0.75rem] font-semibold text-white/45">Publishing studio</span>
        </span>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {NAV.map((item) => {
          const active = isActive(item);
          const count = item.badge ? badges[item.badge] : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold transition",
                  active ? "bg-brand text-brand-fg shadow-[0_8px_24px_-10px_var(--brand)]" : "text-white/60 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                <span className="flex-1">{item.label}</span>
                {count > 0 && <span className={cn("rounded-full px-2 text-xs leading-5 font-bold", active ? "bg-white/25" : "bg-brand text-brand-fg")}>{count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="space-y-2 p-3">
        <a href="/" target="_blank" className="flex h-10 items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold text-white/60 hover:bg-white/[0.06] hover:text-white">
          <ExternalLink className="h-4 w-4" /> View website
        </a>
        <div className="flex items-center gap-2 rounded-2xl bg-white/[0.05] p-2.5 ring-1 ring-white/10">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-display text-sm font-extrabold text-brand-fg uppercase">{(admin.name ?? admin.email).slice(0, 1)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{admin.name ?? admin.email}</p>
            <p className="truncate text-[0.75rem] text-white/45">{admin.role === "owner" ? "Owner" : "Editor"}</p>
          </div>
          <ThemeToggle className="h-8 w-8 text-white/60 hover:bg-white/10 hover:text-white" />
          <form action={signOutAction}>
            <button type="submit" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-danger" aria-label="Sign out" title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </nav>
  );

  const tab = "group flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.7rem] font-semibold transition hover:bg-surface hover:text-fg active:scale-95";
  return (
    <div className="min-h-dvh bg-bg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/70 bg-bg/80 px-3 backdrop-blur-xl lg:hidden">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <span className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2">
          <LogoMark className="h-7 w-7" />
          <span className="font-display text-sm font-extrabold">Studio</span>
        </span>
        <Link href="/sc-control/articles/new" className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-bold text-brand-fg">
          <PenSquare className="h-4 w-4" /> Write
        </Link>
      </header>

      {open && (
        <Portal>
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <button type="button" className="absolute inset-0 bg-black/50 backdrop-blur-sm" aria-label="Close menu" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-slide-in shadow-2xl">
              <button type="button" onClick={() => setOpen(false)} className="absolute top-3 right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
              {sidebar}
            </aside>
          </div>
        </Portal>
      )}

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-8 lg:pb-10">{children}</main>
      </div>

      <nav aria-label="Admin quick" className="fixed inset-x-0 bottom-0 z-30 transform-gpu border-t border-border/70 bg-bg pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.25)] [backface-visibility:hidden] lg:hidden">
        <div className="mx-auto flex h-16 max-w-md px-2">
          {[NAV[0], NAV[1]].map((n) => (
            <Link key={n.href} href={n.href} className={cn(tab, isActive(n) ? "text-brand-text" : "text-subtle")}>
              <n.icon className="h-[22px] w-[22px]" /> {n.label}
            </Link>
          ))}
          <Link href="/sc-control/articles/new" className={cn(tab, "text-fg hover:bg-transparent")} aria-label="Write article">
            <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-brand-fg shadow-[0_8px_24px_-6px_var(--brand)] transition group-hover:scale-105 group-hover:brightness-110">
              <PenSquare className="h-5 w-5" />
            </span>
            Write
          </Link>
          <Link href="/sc-control/comments" className={cn(tab, "relative", pathname.startsWith("/sc-control/comments") ? "text-brand-text" : "text-subtle")}>
            <MessageSquare className="h-[22px] w-[22px]" /> Comments
            {badges.comments > 0 && <span className="absolute top-1.5 right-[22%] h-2 w-2 rounded-full bg-danger" />}
          </Link>
          <button type="button" onClick={() => setOpen(true)} className={cn(tab, "text-subtle")}>
            <Menu className="h-[22px] w-[22px]" /> More
          </button>
        </div>
      </nav>
    </div>
  );
}
