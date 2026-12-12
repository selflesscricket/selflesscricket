import { CheckCircle2, XCircle } from "lucide-react";
import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { requireAdmin } from "@/lib/auth/session";
import { integrations } from "@/lib/env";
import { xToken } from "@/lib/x";
import { db } from "@/lib/supabase/server";
import { AdminUsers, Sessions, type AdminRow, type SessionRow } from "./access";
import { Roles } from "./roles";
import { isSuperOwner } from "@/lib/auth/super-owner";
import { X_ACCOUNT_IMPORT_ENABLED } from "@/features/x-import/config";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const [settings, { data: admins }, sessionsQuery] = await Promise.all([
    getSettings(),
    db().from("admin_users").select("id, email, name, role, active, last_login_at").order("created_at"),
    (() => {
      let q = db()
        .from("admin_sessions")
        .select("id, admin_id, user_agent, created_at, last_seen_at, admin:admin_users(email)")
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("last_seen_at", { ascending: false });
      if (admin.role !== "owner") q = q.eq("admin_id", admin.id);
      return q;
    })(),
  ]);

  const xConnected = Boolean(await xToken());
  const status = [
    { name: "Database (Supabase)", ok: true, note: "Connected" },
    { name: "Email (Resend)", ok: integrations.email(), note: integrations.email() ? "Sign-in codes and notifications are sent" : "Needed for sign-in codes. Set RESEND_API_KEY and EMAIL_FROM." },
    { name: "Images (Cloudinary)", ok: integrations.cloudinary(), note: integrations.cloudinary() ? "Uploads go to Cloudinary" : "Image uploads are off until the CLOUDINARY_* keys are added." },
    // Shown again when the X account import is switched back on (src/features/x-import/config.ts).
    ...(X_ACCOUNT_IMPORT_ENABLED ? [{ name: "X API", ok: xConnected, note: xConnected ? "Account imports enabled" : "Optional. Add the X token on the Post from X page for account imports." }] : []),
  ];

  return (
    <>
      <AdminHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Who can sign in" description={admin.role === "owner" ? "Only these email addresses can receive sign-in codes." : "Only the site owner can change this list."} className="lg:col-span-2">
          <AdminUsers admins={(admins ?? []) as AdminRow[]} canEdit={admin.role === "owner"} selfId={admin.id} />
        </Panel>
        <Panel title="Roles: who can do what" description="Your role decides what you can change in this panel." className="lg:col-span-2">
          <Roles current={isSuperOwner(admin.email) ? "super" : admin.role} />
        </Panel>
        <Panel title="Signed-in devices" description="Sessions last up to 3 days, and end after 24 hours without activity.">
          <Sessions sessions={(sessionsQuery.data ?? []) as unknown as SessionRow[]} currentId={admin.sessionId} selfEmail={admin.email} />
        </Panel>
        <Panel title="Connections">
          <ul className="space-y-3">
            {status.map((s) => (
              <li key={s.name} className="flex gap-3 text-sm">
                {s.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" /> : <XCircle className="h-5 w-5 shrink-0 text-subtle" />}
                <span>
                  <span className="block font-medium">{s.name}</span>
                  <span className="block text-muted">{s.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Comments" description="Readers always see their own comment right away.">
          <SettingsForm
            settingKey="comments"
            initial={settings.comments}
            fields={[
              {
                name: "autoApprove",
                label: "Publish comments immediately (no approval needed)",
                type: "checkbox",
                hint: "On by default. Turn off to hold new comments under Comments → Awaiting review. Spam checks, rate limits and reader reports apply either way, and you can hide or delete any comment.",
              },
            ]}
          />
        </Panel>
        <Panel title="Notifications">
          <SettingsForm
            settingKey="notifications"
            initial={settings.notifications}
            fields={[{ name: "inquiryEmail", label: "Send contact & work inquiries to", type: "email", hint: "Requires Resend. Messages are always saved under Inquiries." }]}
          />
        </Panel>
        <Panel title="Advertising" description="Ads stay off until enabled here. Space is reserved so pages don't jump when ads load.">
          <SettingsForm
            settingKey="ads"
            initial={settings.ads}
            fields={[
              { name: "enabled", label: "Show ads", type: "checkbox" },
              { name: "client", label: "AdSense publisher ID", placeholder: "ca-pub-0000000000000000" },
              { name: "slots.home", label: "Homepage slot ID", hint: "Add an Advertisement section on the Homepage page to place it." },
              { name: "slots.listing", label: "Category & listing pages slot ID" },
              { name: "slots.article", label: "Inside articles slot ID", hint: "Placed after the third paragraph." },
              { name: "slots.sidebar", label: "Article sidebar slot ID (desktop only)" },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
