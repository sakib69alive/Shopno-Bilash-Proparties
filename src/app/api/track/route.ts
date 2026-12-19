import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { STAFF_ROLES } from "@/config/roles";
import {
  browserFrom,
  classifySource,
  cleanQrLabel,
  cleanText,
  deviceFrom,
  geoFrom,
  isBot,
} from "@/features/visitors/classify";

/**
 * Receives one beacon per public page view from `VisitTracker` (Admin →
 * Visitors). Always answers 204 — a visitor's page never waits on, or
 * learns anything from, this endpoint. Staff signed in to the admin panel
 * are not counted, so the owner's own browsing doesn't inflate the numbers.
 */
export const dynamic = "force-dynamic";

const ID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  const agent = request.headers.get("user-agent") ?? "";
  if (isBot(agent)) return done();

  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 2000) return done();
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return done();
  }

  const visitorId = typeof body.v === "string" && ID.test(body.v) ? body.v : "";
  const sessionId = typeof body.s === "string" && ID.test(body.s) ? body.s : "";
  const path = typeof body.p === "string" ? body.p.slice(0, 200) : "";
  if (!visitorId || !sessionId || !path.startsWith("/") || /^\/(admin|portal|api|login|go|q)(\/|$)/.test(path)) return done();

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session && STAFF_ROLES.includes(session.role)) return done();
  }

  const qrCode = cleanQrLabel(body.qr);
  const referrerHost = cleanText(body.ref, 100).toLowerCase();
  const utmSource = cleanText(body.us, 60);
  const utmMedium = cleanText(body.um, 60);
  const utmCampaign = cleanText(body.uc, 60);
  const adClick = body.ad === "g" || body.ad === "f" ? body.ad : "";
  const source = classifySource({ referrerHost, qr: qrCode, utmSource, utmMedium, utmCampaign, adClick });
  const campaign = [utmSource, utmMedium, utmCampaign].filter(Boolean).join(" / ") || (adClick === "g" ? "Google Ads" : adClick === "f" ? "Facebook ad" : "");
  const { country, city } = geoFrom(request.headers);

  try {
    await prisma.siteVisit.create({
      data: {
        id: randomUUID(),
        visitorId,
        sessionId,
        path: cleanText(path, 200) || "/",
        source,
        qrCode,
        referrerHost,
        campaign,
        country,
        city,
        device: deviceFrom(agent),
        browser: browserFrom(agent),
        isLanding: body.l === true,
      },
    });
  } catch {
    // A missing table (migration not yet deployed) must never break the site.
  }
  return done();
}
