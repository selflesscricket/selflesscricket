import { Home, Search } from "lucide-react";
import { LogoMark } from "@/components/branding/logo";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ink px-4 text-center text-white">
      <CricketPattern className="text-white opacity-[0.05]" />
      <div className="pointer-events-none absolute top-1/3 left-1/2 -z-10 h-96 w-96 -translate-x-1/2 rounded-full bg-brand opacity-25 blur-[120px]" />
      <LogoMark glow className="h-20 w-20" />
      <p className="text-outline-white mt-8 font-display text-8xl leading-none font-extrabold sm:text-9xl">404</p>
      <h1 className="mt-4 font-display text-2xl font-extrabold sm:text-3xl">Bowled! This page is out.</h1>
      <p className="mt-2 max-w-sm text-white/60">The story may have moved, or the link may be mistyped.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/" size="lg"><Home className="h-4 w-4" /> Back to home</ButtonLink>
        <ButtonLink href="/search" variant="glass" size="lg"><Search className="h-4 w-4" /> Search stories</ButtonLink>
      </div>
    </div>
  );
}
