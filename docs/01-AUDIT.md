# Stage 1 — Audit of the existing Selfless Cricket site

Audited 2026-10-23/24 from the public internet. No source repository, admin login or database
credentials were available; everything below comes from the public site, the public CMS read API,
and page markup.

## 1. What exists today

| Piece | Technology | URL |
|---|---|---|
| Public site | Astro (static/SSR, `/_astro/*` assets), Tailwind, Cloudflare in front | https://selflesscricket.tsblack.in/ |
| CMS + admin | Payload CMS 3 on Next.js (`@layer payload-default`), password login | https://selflesscricket-admin.tsblack.in/admin |
| Content API | Payload REST, **public read** for posts/categories/players/teams/tournaments/tags/media | https://selflesscricket-cms-api.tsblack.in/api |
| Media | Payload uploads served from `/api/media/file/<name>` (webp + resized sizes) | same host |
| Production domain | `selflesscricket.com` did not resolve over HTTPS at audit time | — |

Contact email shown on the site (Cloudflare-obfuscated): `contact@selflesscricket.com`.
Social profiles (from the site's Organization JSON-LD and footer): X `@selflesscricket`,
Instagram `@selflesscricket`, Threads `@selflesscricket`, YouTube `@selflesscricket`,
Facebook `selflesscricket`.

## 2. Content inventory (from the public API)

| Collection | Count | Notes |
|---|---|---|
| posts | 269 | all `published`, all dated 2026, every post has a `featuredImage` and a `sourceTweetId` |
| categories | 6 | opinion-fan-reactions, records-stats, transfers-rumours, player-news, international-cricket, ipl |
| players | 22 | name + slug only; photo/role/batting/bowling/bio fields exist but are empty |
| teams | 17 | `category` is `international` for every team, including IPL franchises (data error to fix) |
| tournaments | 8 | the-hundred, odi-world-cup, asia-cup, women-s-premier-league, ranji-trophy, t20-world-cup, icc-champions-trophy, ipl |
| tags | 0 | collection exists, unused |
| media | ~300 | webp originals + `thumbnail` size, focal point, alt text (often the raw tweet text) |
| authors | 1 | "Selfless Cricket" |

Post fields: `title, slug, status, publishedAt, author, excerpt, featuredImage, body (Lexical JSON),
categories[], primaryCategory, tags[], teams[], players[], tournaments[], sourceTweetId,
sourceMedia[], readingTimeMinutes, wordCount, views, effectiveFrom, effectiveTo`.
Bodies contain only paragraph/text nodes (no headings, links or embeds yet) — migration is lossless
as plain paragraphs.

## 3. Route inventory (must be preserved)

| Route | Purpose | New app |
|---|---|---|
| `/` | Homepage | kept |
| `/posts/{slug}` | Article (slug ends in the X post id) | **kept unchanged** |
| `/blog` | "Categories" index | kept |
| `/category/{slug}` | Category listing | kept |
| `/players`, `/player/{slug}` | Players directory / profile (note singular detail route) | kept |
| `/teams`, `/team/{slug}` | Teams | kept |
| `/tournaments`, `/tournament/{slug}` | Tournaments | kept |
| `/year`, `/year/{yyyy}` | Archive by year | kept |
| `/best-stories` | Most-viewed stories (`views > 0`, sorted by views) | kept |
| `/about` (+ `#contact`) | About, timeline, values, stats, collaborators, contact form | kept |
| `/privacy-policy` | Privacy policy (mentions AdSense + Analytics) | kept |
| `/search-index.json` | Client search index used by Ctrl+K overlay | replaced by `/search` + `/api/search`; old URL kept as a JSON endpoint |
| unknown paths | currently return the homepage with 200 (soft 404 — SEO problem) | real 404 |
| `/robots.txt`, `/sitemap.xml` | currently fall through to the homepage HTML (missing) | added |

## 4. Feature checklist (existing → plan)

- [x] Header with wordmark, News, Categories (`/blog`), Browse menu (Players/Teams/Tournaments/Archive by Year), About
- [x] Ctrl/Cmd+K search overlay → kept, backed by server search
- [x] Light/dark theme toggle persisted in `localStorage` (`selflesscricket-theme`), applied before paint → kept
- [x] Homepage: About strip, platform follower counts (X 30K+, Instagram 10K+, Threads 200K+), animated
      stats (1.5B+ impressions, 20M+ likes, 10M+ visits, 100M+ engagement, 15+ countries),
      collaborator logos (Swiggy, Probo, Polymarket, SportsClaus, Netflix, OddsPlay) → kept as
      **admin-editable** figures; the client must confirm they are current
- [x] Featured story, Trending Now, Most read this week, Trending Topics, Latest News with Load More,
      one section per category with "View More" → all kept, configurable
- [x] Article page: category, title, date, reading time, body, linked team/player/tournament chips,
      "Originally posted on X", related stories, breadcrumbs, latest news, scroll-to-top pill → kept
- [x] View counter (`views`) → replaced by deduplicated view events
- [x] About page: story, 2022–2026 timeline, values (Unity/Authenticity/Unbiased), stats, contact form
- [ ] Contact form is a `mailto:` link → replaced with a real stored form + Resend notification
- [x] "Work Inquiries" footer link (pointed at `/about#contact`) → dedicated work-inquiry type
- [x] Footer: blurb, Quick Links, Admin link, contact email, copyright
- [x] Organization/WebSite JSON-LD, OG/Twitter cards, favicon set, manifest → kept and extended
- [x] Privacy policy mentions AdSense → ad slots are prepared but off by default

## 5. Defects found in the current site

1. Soft 404s: any unknown URL returns the homepage with HTTP 200.
2. No `robots.txt` or `sitemap.xml`.
3. Canonical URLs point at `tsblack.in`, not the production domain.
4. Contact form is `mailto:` only — nothing is stored, and it fails without a mail client.
5. All teams are labelled `international`, including IPL franchises.
6. Media alt text is frequently the full raw tweet text or a filename.
7. Some imported posts have the raw tweet as their title (e.g. "I'm ashamed today.").

## 6. Migration plan

1. `scripts/migrate-from-payload.ts` reads the public Payload API with pagination (no credentials
   needed), and is **idempotent**: rows are keyed by `legacy_id`, re-runs update rather than duplicate.
2. Order: categories → teams → players → tournaments → media → posts → relations.
3. Images: each `featuredImage` is uploaded to Cloudinary from its public URL (`public_id` =
   `selfless-cricket/legacy/<filename>`). If Cloudinary is not configured, the original URL is kept as
   an external media record so nothing breaks.
4. Lexical body → sanitized HTML (paragraphs, line breaks, basic marks, links).
5. `publishedAt`, `createdAt`, `updatedAt`, `views`, `sourceTweetId` preserved exactly; `views` becomes
   the article's `legacy_views` baseline so Best Stories ordering does not reset.
6. Slugs preserved, so `/posts/{slug}` URLs are unchanged; no redirects are needed for existing content.
   The redirects table covers any later slug edits (an edit auto-creates a 301).
7. Run against staging first, compare counts, then re-run right before the DNS switch.
   Rollback = point DNS back at the current Astro deployment, which is untouched.

## 7. Limitations of this audit

- No access to the Payload admin, its database or source code, so private fields (drafts, users,
  hooks, any X integration code) are unknown. The API only exposed published posts.
- The stats, follower counts and collaborator brands are copied from the current site; they are the
  client's claims and must be confirmed by the client before launch.
- `selflesscricket.com` was not serving a site at audit time, so no URLs exist there to preserve.
