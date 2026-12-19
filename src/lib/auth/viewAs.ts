import { SignJWT, jwtVerify } from "jose";
import { getAuthSecret } from "@/lib/auth/session";

/**
 * "View as a client": a staff member looks at the client app exactly as one client sees it, without signing in as them.
 *
 * - The cookie is scoped to `/portal`, so the Admin pages never see it.
 * - `proxy.ts` is the only thing that turns it into the `x-viewas` header, and it lets nothing but GET/HEAD through while it
 *   is active — every Server Action is a POST, so nothing the visitor taps can change the client's data, mark a
 *   notification read, record an install, or save a setting.
 * - The token is signed, names the staff member who started it, and `getCurrentUser` checks that the real session still
 *   belongs to that same staff member, so a header sent by hand does nothing.
 */
export const VIEW_AS_COOKIE = "sbp_viewas";
export const VIEW_AS_HEADER = "x-viewas";
export const VIEW_AS_SECONDS = 60 * 60 * 2;

export interface ViewAsPayload {
  /** The client's user id. */
  sub: string;
  /** The staff member who started it. */
  act: string;
}

const key = () => new TextEncoder().encode(getAuthSecret());

export async function createViewAsToken(clientUserId: string, actorId: string): Promise<string> {
  return new SignJWT({ act: actorId, typ: "viewas" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(clientUserId)
    .setIssuedAt()
    .setExpirationTime(`${VIEW_AS_SECONDS}s`)
    .sign(key());
}

export async function verifyViewAsToken(token: string | undefined | null): Promise<ViewAsPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.typ !== "viewas" || !payload.sub || typeof payload.act !== "string") return null;
    return { sub: payload.sub, act: payload.act };
  } catch {
    return null;
  }
}
