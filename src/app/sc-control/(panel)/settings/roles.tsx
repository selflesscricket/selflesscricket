import { Check, Crown, PenLine, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUPER_OWNER_EMAIL } from "@/lib/auth/super-owner";

type Role = "super" | "owner" | "editor";

/** Plain-language summary of the three roles, matching what the server actually allows. */
const ROLES: { id: Role; title: string; icon: typeof Crown; who: string; can: string[] }[] = [
  {
    id: "editor",
    title: "Editor",
    icon: PenLine,
    who: "Writers and editors",
    can: [
      "Write, edit, publish, schedule, unpublish and delete stories (Cricket and Politics)",
      "Post from X, upload images and videos, manage the media library",
      "Approve, hide and delete comments; read contact messages",
      "Edit the website: homepage, menus, categories, players, teams, tournaments, tags, redirects, appearance, SEO",
      "See and sign out their own devices",
    ],
  },
  {
    id: "owner",
    title: "Owner",
    icon: ShieldCheck,
    who: "Site owners",
    can: [
      "Everything an editor can do",
      "Add people, choose Editor or Owner, remove or restore access",
      "See everyone's signed-in devices and sign anyone out",
    ],
  },
  {
    id: "super",
    title: "Super owner",
    icon: Crown,
    who: SUPER_OWNER_EMAIL,
    can: [
      "Everything an owner can do",
      "Can never be removed, made an editor, or signed out by anyone else",
      "Only the super owner can sign out the super owner's devices",
    ],
  },
];

export function Roles({ current }: { current: Role }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {ROLES.map((r) => (
        <div key={r.id} className={cn("rounded-2xl p-4 ring-1", r.id === current ? "bg-brand-soft ring-brand/40" : "bg-surface/50 ring-border")}>
          <div className="flex items-center gap-2">
            <r.icon className="h-5 w-5 text-brand-text" />
            <h3 className="font-display font-extrabold">{r.title}</h3>
            {r.id === current && <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[0.7rem] font-bold text-brand-fg">You</span>}
          </div>
          <p className="mt-1 text-xs text-muted">{r.who}</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {r.can.map((c) => (
              <li key={c} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
