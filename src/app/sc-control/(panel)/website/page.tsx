import { ArrowRightLeft, FileText, Flag, Hash, Landmark, LayoutTemplate, Link2, ListTree, MapPin, Palette, Search, Shapes, Shield, Trophy, User, Users } from "lucide-react";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/ui";

export const metadata = { title: "Website" };

const GROUPS = [
  {
    title: "Pages & layout",
    items: [
      { href: "/sc-control/website/homepage", label: "Homepage", text: "Featured story, section order and visibility", icon: LayoutTemplate },
      { href: "/sc-control/website/content", label: "Page text", text: "Homepage, About, footer and privacy wording", icon: FileText },
      { href: "/sc-control/website/menus", label: "Menus & links", text: "Top menu, Browse menu and footer links", icon: ListTree },
      { href: "/sc-control/website/appearance", label: "Appearance", text: "Brand color and live preview", icon: Palette },
      { href: "/sc-control/website/about", label: "Figures & partners", text: "Audience numbers, mockups and partner logos", icon: Shapes },
    ],
  },
  {
    title: "Organising stories",
    items: [
      { href: "/sc-control/website/categories", label: "Categories", text: "Names, descriptions and order", icon: Hash },
      { href: "/sc-control/website/players", label: "Players", text: "Profiles, photos and teams", icon: User },
      { href: "/sc-control/website/teams", label: "Teams", text: "Logos and descriptions", icon: Users },
      { href: "/sc-control/website/tournaments", label: "Tournaments", text: "Competitions and their teams", icon: Trophy },
      { href: "/sc-control/website/politicians", label: "Politicians", text: "Leaders in Politics stories", icon: Landmark },
      { href: "/sc-control/website/parties", label: "Parties", text: "Political parties", icon: Flag },
      { href: "/sc-control/website/regions", label: "Regions", text: "States and regions", icon: MapPin },
      { href: "/sc-control/website/tags", label: "Tags", text: "Rename or remove tags", icon: Hash },
    ],
  },
  {
    title: "Links & search engines",
    items: [
      { href: "/sc-control/website/links", label: "Social & contact links", text: "Footer links and contact email", icon: Link2 },
      { href: "/sc-control/website/seo", label: "SEO defaults", text: "Site title and description", icon: Search },
      { href: "/sc-control/website/redirects", label: "Redirects", text: "Keep old links working", icon: ArrowRightLeft },
    ],
  },
];

export default function WebsitePage() {
  return (
    <>
      <AdminHeader title="Website" description="Everything readers see, apart from the articles themselves." />
      <div className="space-y-8">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="mb-3 text-xs font-semibold tracking-wider text-subtle uppercase">{g.title}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className="flex h-full items-start gap-3 rounded-3xl bg-card shadow-card ring-1 ring-border/60 p-4 transition hover:border-brand">
                    <span className="rounded-xl bg-brand-soft p-2 text-brand-text"><i.icon className="h-5 w-5" /></span>
                    <span>
                      <span className="block font-semibold">{i.label}</span>
                      <span className="block text-sm text-muted">{i.text}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="flex items-center gap-2 text-sm text-muted"><Shield className="h-4 w-4" /> Ads, notifications and who can sign in are under Settings.</p>
      </div>
    </>
  );
}
