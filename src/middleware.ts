import { NextResponse, type NextRequest } from "next/server";

const VISITOR_COOKIE = "sc_vid";
const SESSION_COOKIE = "sc_admin";

const secure = (req: NextRequest) => req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

/** The normal 404 page, without revealing that anything exists at this address. */
function notFound(req: NextRequest) {
  return NextResponse.rewrite(new URL("/page-not-found", req.url), { status: 404 });
}

/** Address of the admin panel. The old /admin address answers 404 like any unknown page. */
const PANEL = "/sc-control";

/**
 * 1. Panel pages without a session cookie go to the panel login. This is only a fast path: every panel page
 *    and action still validates the session server-side (requireAdmin).
 * 2. Public visitors get a random anonymous id cookie used for guest likes, comments and views.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return notFound(req);

  if (pathname === PANEL || pathname.startsWith(`${PANEL}/`)) {
    let res: NextResponse;
    if (!pathname.startsWith(`${PANEL}/login`) && !req.cookies.get(SESSION_COOKIE)) {
      const url = req.nextUrl.clone();
      url.pathname = `${PANEL}/login`;
      url.search = "";
      res = NextResponse.redirect(url);
    } else {
      res = NextResponse.next();
    }
    // Panel responses are private: never stored by browsers or shared caches.
    res.headers.set("cache-control", "private, no-store");
    res.headers.set("x-robots-tag", "noindex, nofollow");
    return res;
  }

  if (!req.cookies.get(VISITOR_COOKIE)) {
    const id = crypto.randomUUID().replace(/-/g, "");
    // Make the id visible to server components rendering this same request.
    req.cookies.set(VISITOR_COOKIE, id);
    const res = NextResponse.next({ request: { headers: req.headers } });
    res.cookies.set(VISITOR_COOKIE, id, {
      httpOnly: true,
      secure: secure(req),
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|brand|robots.txt|sitemap.xml|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
