import Script from "next/script";
import type { Settings } from "@/features/settings/queries";
import { cn } from "@/lib/utils";

type Placement = keyof Settings["ads"]["slots"];

/**
 * Reserved, labelled ad space. Renders nothing unless ads are enabled and the placement has a slot id,
 * and always reserves its height so an ad loading late never shifts the page.
 */
export function AdSlot({ ads, placement, className }: { ads: Settings["ads"]; placement: Placement; className?: string }) {
  const slot = ads.slots[placement];
  if (!ads.enabled || !ads.client || !slot) return null;
  return (
    <aside aria-label="Advertisement" className={cn("my-8 flex flex-col items-center", className)}>
      <span className="mb-1 text-[0.7rem] tracking-widest text-subtle uppercase">Advertisement</span>
      <div className="flex min-h-[250px] w-full items-center justify-center overflow-hidden rounded bg-surface">
        <ins className="adsbygoogle block w-full" style={{ display: "block", minHeight: 250 }} data-ad-client={ads.client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
      </div>
      <Script id={`ad-${placement}`} strategy="lazyOnload">{`(window.adsbygoogle=window.adsbygoogle||[]).push({});`}</Script>
    </aside>
  );
}

export function AdsLoader({ ads }: { ads: Settings["ads"] }) {
  if (!ads.enabled || !/^ca-pub-\d+$/.test(ads.client)) return null;
  return (
    <Script
      id="adsense"
      strategy="lazyOnload"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads.client}`}
    />
  );
}
