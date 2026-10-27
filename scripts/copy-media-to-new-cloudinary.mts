/**
 * Hand-over helper: copies every Selfless Cricket file (images and videos under "selfless-cricket/") from the old
 * Cloudinary account to the client's, keeping the same public IDs. Only reads the old account; never deletes anything.
 * Safe to re-run: files already in the new account are skipped.
 *
 *   npx tsx scripts/copy-media-to-new-cloudinary.mts            # dry run: lists what would be copied
 *   npx tsx scripts/copy-media-to-new-cloudinary.mts --copy     # copies
 *
 * Old keys come from .env.local (CLOUDINARY_*), new ones from .env.migration (NEW_CLOUDINARY_*).
 */
import { readFileSync } from "node:fs";
import { v2 as cloudinary } from "cloudinary";

const FOLDER = "selfless-cricket/";
const readEnv = (file: string) =>
  Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")]),
  );
const local = readEnv(".env.local");
const mig = readEnv(".env.migration");
const OLD = { cloud_name: local.CLOUDINARY_CLOUD_NAME, api_key: local.CLOUDINARY_API_KEY, api_secret: local.CLOUDINARY_API_SECRET };
const NEW = { cloud_name: mig.NEW_CLOUDINARY_CLOUD_NAME, api_key: mig.NEW_CLOUDINARY_API_KEY, api_secret: mig.NEW_CLOUDINARY_API_SECRET };
if (Object.values({ ...OLD, ...NEW }).some((v) => !v)) throw new Error("Missing Cloudinary keys in .env.local or .env.migration");
if (OLD.cloud_name === NEW.cloud_name) throw new Error("Old and new cloud names are the same");
const copy = process.argv.includes("--copy");

type Res = { public_id: string; secure_url: string; bytes: number };
async function list(type: "image" | "video", cfg: typeof OLD): Promise<Res[]> {
  cloudinary.config(cfg);
  const out: Res[] = [];
  let next_cursor: string | undefined;
  do {
    const r = await cloudinary.api.resources({ resource_type: type, type: "upload", prefix: FOLDER, max_results: 500, next_cursor });
    out.push(...(r.resources as Res[]));
    next_cursor = r.next_cursor;
  } while (next_cursor);
  return out;
}

let copied = 0, skipped = 0, failed = 0;
for (const type of ["image", "video"] as const) {
  const old = await list(type, OLD);
  const have = new Set((await list(type, NEW)).map((r) => r.public_id));
  const todo = old.filter((r) => !have.has(r.public_id));
  skipped += old.length - todo.length;
  console.log(`${type}: ${old.length} in old account, ${old.length - todo.length} already copied, ${todo.length} to copy (${(todo.reduce((s, r) => s + r.bytes, 0) / 1e6).toFixed(1)} MB)`);
  if (!copy) continue;
  cloudinary.config(NEW);
  for (const r of todo) {
    try {
      await cloudinary.uploader.upload(r.secure_url, { public_id: r.public_id, resource_type: type, overwrite: false, use_filename: false, unique_filename: false });
      copied++;
      if (copied % 25 === 0) console.log(`  ${copied} copied`);
    } catch (err) {
      failed++;
      console.error(`  FAILED ${type} ${r.public_id}:`, (err as { error?: { message?: string } }).error?.message ?? err);
    }
  }
}
console.log(copy ? `done: ${copied} copied, ${skipped} already there, ${failed} failed` : "dry run only; add --copy to copy");
if (failed) process.exitCode = 1;
