# Architecture

## Stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js 15.5 App Router, React 19, TypeScript strict | Server Components for pages, Server Actions for admin writes |
| Styling | Tailwind CSS 4 + CSS custom properties | One token set in `globals.css`; brand color injected from the DB |
| Database | Supabase Postgres via `@supabase/supabase-js` (service role, server only) | Supabase Auth is **not** used |
| Admin auth | Custom email OTP; codes sent with Resend | `src/lib/auth/*` |
| Media | Cloudinary (signed direct uploads, `f_auto,q_auto` delivery) | DB stores public_id, URL, size, alt |
| Editor | Tiptap 3 (StarterKit + image + X-embed node) | HTML sanitized server-side on every save |
| Validation | Zod 4 | Shared schemas in `src/features/*/schema.ts` |
| Tests | Vitest | `tests/` |

## Layout

```
src/
  app/
    (public)/…          public routes (header/footer layout)
    admin/login         sign-in (outside the admin shell)
    admin/(panel)/…     admin pages, all behind requireAdmin()
    admin/preview/[id]  desktop/mobile preview
    api/…               JSON endpoints for guests (likes, views, comments, inquiries, search) + cron
    sitemap.ts, robots.ts, feed.xml, search-index.json (legacy), opengraph-image, icons
  components/           ui primitives, layout, articles, comments, sharing, admin
  features/<feature>/   queries.ts (reads) · actions.ts ("use server" writes) · schema.ts · service.ts
  lib/                  env, supabase, auth, security, sanitize, theme, seo, cloudinary, x, email
supabase/migrations/    schema, RLS, functions, triggers, seed settings
scripts/                migrate-from-payload.ts, add-admin.ts
tests/
```

## Security model

- **One trust boundary.** The browser never talks to Supabase. Every query runs on the server with the
  service-role key. RLS is enabled on every table with no policies, and all privileges are revoked from
  `anon`/`authenticated`, so a leaked anon key exposes nothing.
- **Admin authorization** is checked in the `(panel)` layout *and* at the top of every Server Action
  (`requireAdmin()`); middleware only does a fast cookie-presence redirect.
- **Guests** can only call the narrow endpoints in `src/app/api/*`; each validates with Zod, checks the
  article is live, rate-limits in Postgres, and uses an anonymous HMAC-hashed browser id.
- **CSRF:** Server Actions have Next.js's built-in origin check; JSON POST routes call
  `assertSameOrigin()`; cookies are `SameSite=Lax`, `HttpOnly`, `Secure` in production.
- **XSS:** article HTML is allow-list sanitized on save (`sanitizeArticleHtml`); comments render as text;
  JSON-LD is escaped; the brand color is validated before it is written into CSS.
- Security headers in `next.config.ts` (HSTS, nosniff, frame-options, referrer, permissions); admin is `noindex`.
- Audit log (`audit_log`) records sign-ins, publishing, deletions, settings and access changes.

## Admin sign-in (email OTP)

1. `requestCode(email)`: normalise → rate-limit (1/min, 5/hour per email, 10/hour per IP) → look up an
   **active** row in `admin_users`. Unknown emails get the same response and no email (no enumeration).
2. 6-digit code from `crypto.randomInt`; stored as `HMAC-SHA256(AUTH_SECRET, email:code)`, 10-minute
   expiry; earlier unused codes are invalidated. Sent with Resend. Codes are never logged.
3. `verifyCode`: rate-limited; newest unconsumed code; expiry and 5-attempt lockout; constant-time
   comparison; consumed with a conditional update (`consumed_at is null`) so it is single-use even under
   concurrency.
4. Session: 32 random bytes in an `HttpOnly` cookie; only its SHA-256 is stored. 7-day absolute, 24-hour
   idle expiry; revocable per device in Settings; removing someone's access revokes their sessions.
5. No registration path exists. The first owner is added with `npm run admin:add`; owners manage the
   allowlist in Settings.

## Content model

`articles` is the centre. Publishing state is explicit (`draft | scheduled | published | archived`).
**An article is live when** status is `published` or `scheduled` **and** `published_at <= now()`, so
scheduling works without a job; the 15-minute cron only flips the label and refreshes caches.
All writes go through `saveArticle()` (`src/features/articles/service.ts`), used by the editor, X import
and duplicate — sanitising, slug uniqueness, reading time, relations, revisions, auto-redirects on slug
change, and cache refresh live in one place.

## Engagement & rankings (real data only)

| Metric | Source |
|---|---|
| Views | `article_views`, one row per visitor per article per day (PK enforces it) |
| Most Read (homepage) | `most_read(7 days)` over view events; falls back to all-time when there's little data |
| Best Stories / sort "Most Read" | `total_views` = new views + `legacy_views` carried over from the old CMS |
| Most Liked / Most Discussed | `like_count` / `comment_count` (approved only), kept by triggers |
| Trending Now | `refresh_trending()`: (views + 3·likes + 5·comments in last 72 h) ÷ (age h + 2)^1.2 |
| Trending Topics | players/teams/tournaments linked by stories of the last 30 days |
| On This Day | stories published on today's date in earlier years (empty until there is history) |

Guest likes are deduplicated per browser cookie; this deters casual repeats but cannot stop someone
clearing cookies or using several browsers.

## Theme

`site_settings.appearance.primary` → `themeCss()` writes `--brand`, `--brand-fg` (auto white/dark text),
`--brand-text` (shaded to ≥4.5:1 on light and dark surfaces) and `--brand-soft` into a `<style>` in the
root layout. Saving revalidates every page, so the new color is live immediately with no deploy.

## Caching

Public pages use ISR (`revalidate` 5–60 min). Admin writes call `revalidatePath("/", "layout")` (and the
article path), so changes appear immediately. Filtered/search pages render per request. Settings are
cached with `unstable_cache` under the `settings` tag.

## X import

Official X API v2 only (`src/lib/x.ts`): user lookup, user timeline (100/page, retweets & replies
excluded), single post. Each "fetch" call is one page; the cursor is stored in `x_import_jobs` so imports
pause on rate limits and resume exactly. `x_posts.id` is the X post id and `articles.source_x_post_id` is
unique, so duplicates are impossible. Imports run in batches of 5 with per-post results and "retry failed".
Without API access, single public posts use X's public oEmbed (text only), and full history can be
loaded from the account's X data archive (`tweets.js`, parsed in the browser).
