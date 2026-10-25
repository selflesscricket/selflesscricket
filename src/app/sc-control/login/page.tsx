import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/branding/logo";
import { BrandTicker } from "@/components/home/brand-hero";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { getSettingsSafe } from "@/features/settings/queries";
import { currentAdmin } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage() {
  if (await currentAdmin().catch(() => null)) redirect("/sc-control");
  const { content } = await getSettingsSafe();
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative isolate flex flex-col justify-between overflow-hidden bg-ink text-white">
        <CricketPattern className="text-white opacity-[0.05]" />
        <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-brand opacity-30 blur-[120px]" />
        <div className="hidden px-10 pt-10 lg:block">
          <Wordmark invert />
        </div>
        <div className="pb-6 lg:pb-0">
          <BrandTicker content={content} />
        </div>
        <div className="hidden px-10 pb-10 lg:block">
          <p className="font-display text-3xl leading-tight font-extrabold tracking-tight">Publishing studio</p>
          <p className="mt-2 max-w-sm text-white/55">Write, import from X, moderate and run the whole site from one place.</p>
        </div>
      </aside>
      <main className="-mt-6 flex items-start justify-center rounded-t-[2rem] bg-bg px-4 pt-10 pb-12 lg:mt-0 lg:items-center lg:rounded-none lg:pt-0">
        <div className="w-full max-w-sm">
          <LoginForm />
          <p className="mt-8 text-center text-xs text-subtle">Only authorised Selfless Cricket editors can sign in.</p>
        </div>
      </main>
    </div>
  );
}
