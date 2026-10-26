import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "sc_admin";

/** The normal 404 page, without revealing that anything exists at this address. */
function notFound(req: NextRequest) {
  const res = NextResponse.rewrite(new URL("/page-not-found", req.url), { status: 404 });
  // Never stored at the edge: a cached copy could outlive the 404 and show a normal page here.
  res.headers.set("cache-control", "private, no-store");
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

/** Address of the admin panel. The old /admin address answers 404 like any unknown page. */
const PANEL = "/sc-control";

/**
 * Panel pages without a session cookie go to the panel login. This is only a fast path: every panel page
 * and action still validates the session server-side (requireAdmin).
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

  return NextResponse.next();
}

// Only the panel and the retired /admin address. Public pages skip middleware entirely, so the CDN can serve them
// straight from its edge cache (the visitor cookie is created by the engagement API routes instead).
export const config = {
  matcher: ["/admin", "/admin/:path*", "/sc-control", "/sc-control/:path*"],
};
