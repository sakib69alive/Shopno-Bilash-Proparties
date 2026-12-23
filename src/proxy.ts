import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { STAFF_ROLES } from "@/config/roles";
import { VIEW_AS_COOKIE, VIEW_AS_HEADER, verifyViewAsToken } from "@/lib/auth/viewAs";

/**
 * First line of defense for `/admin/*` and `/portal/*` (Admin Step 3
 * brief §8/§32) — runs on the Edge runtime before any page component
 * renders, so a signed-out request never even reaches `AdminLayout`/
 * `PortalLayout`'s own server-side check. Those layout checks stay in
 * place too (defense in depth, not redundancy) — this only verifies the
 * token's signature/expiry and, for `/admin/*`, that its role is a staff
 * role; it never touches the user repository (Edge can't use
 * `node:crypto`-based `lib/auth/password.ts`, and doesn't need to here).
 *
 * Named `proxy.ts`/`export function proxy`, not the older `middleware.ts`/
 * `middleware` — Next.js 16.3 renamed the convention (the old name still
 * works but logs a deprecation warning at build time); this is a new file
 * this step, so it uses the current name directly. Lives at `src/proxy.ts`,
 * not the project root, since this project uses a `src/` directory for
 * everything under `src/app`.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Hacking tools that announce themselves get nothing.
  if (/sqlmap|nikto|nmap|masscan|zgrab|wpscan|acunetix|nessus/i.test(request.headers.get("user-agent") ?? "")) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  // Files this site has never had: only a bot looking for a weak spot asks for them.
  if (/^\/(wp-|xmlrpc\.php|\.env|\.git|phpmyadmin)/i.test(pathname)) {
    const trap = new URL("/api/security/trap", request.url);
    trap.searchParams.set("p", pathname);
    return NextResponse.rewrite(trap);
  }
  const isAdminRoute = pathname.startsWith("/admin");
  const isPortalRoute = pathname.startsWith("/portal");

  if (!isAdminRoute && !isPortalRoute) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // "View as a client" (Admin → Visual editor): only for /portal, only while the real session is the staff member who started it,
  // and strictly read-only — no POST (so no Server Action) gets through.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(VIEW_AS_HEADER);
  const viewAsToken = request.cookies.get(VIEW_AS_COOKIE)?.value;
  if (isPortalRoute && viewAsToken) {
    const viewAs = await verifyViewAsToken(viewAsToken);
    if (viewAs && viewAs.act === session.sub && STAFF_ROLES.includes(session.role)) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return NextResponse.json({ error: "Read-only: you are viewing this as a client." }, { status: 403 });
      }
      requestHeaders.set(VIEW_AS_HEADER, viewAsToken);
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
  }

  if (isAdminRoute && !STAFF_ROLES.includes(session.role)) {
    // Signed in, just not staff — send them to their own area rather than
    // back to /login (they don't need to re-authenticate, they simply
    // don't have access to this one). AdminLayout's own check renders the
    // real PermissionDeniedState for anyone who somehow still reaches it.
    return NextResponse.redirect(new URL("/portal", request.url));
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*", "/wp-admin/:path*", "/wp-content/:path*", "/wp-login.php", "/xmlrpc.php", "/.env", "/.git/:path*", "/phpmyadmin/:path*"],
};
