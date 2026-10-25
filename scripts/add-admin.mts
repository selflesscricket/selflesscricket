/**
 * Adds (or re-enables) an administrator email on the allowlist. Needed once, to create the first owner;
 * after that the owner can manage people from Admin → Settings.
 *
 *   npm run admin:add -- you@example.com "Your Name" owner
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local" });
config();

const [email, name, role = "owner"] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Usage: npm run admin:add -- email@example.com "Name" [owner|editor]');
  process.exit(1);
}
if (role !== "owner" && role !== "editor") {
  console.error("Role must be owner or editor");
  process.exit(1);
}

const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { error } = await db.from("admin_users").upsert({ email: email.toLowerCase(), name: name ?? null, role, active: true }, { onConflict: "email" });
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log(`${email} can now sign in as ${role}.`);
