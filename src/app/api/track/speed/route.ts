import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { STAFF_ROLES } from "@/config/roles";
import { cleanText, deviceFrom, isBot } from "@/features/visitors/classify";

/** Stores real visitors' Core Web Vitals from `SpeedReporter`. Always 204; staff and bots are skipped. */
export const dynamic = "force-dynamic";

const LIMITS: Record<string, number> = { LCP: 60_000, FCP: 60_000, TTFB: 60_000, INP: 20_000, CLS: 10 };
const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  const agent = request.headers.get("user-agent") ?? "";
  if (isBot(agent)) return done();

  let body: { m?: unknown; c?: unknown; l?: unknown };
  try {
    const text = await request.text();
    if (text.length > 3000) return done();
    body = JSON.parse(text);
  } catch {
    return done();
  }
  if (!Array.isArray(body.m)) return done();

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session && STAFF_ROLES.includes(session.role)) return done();
  }

  const device = deviceFrom(agent);
  const connection = cleanText(body.c, 12);
  const lite = body.l === true;
  const rows = body.m
    .slice(0, 10)
    .map((raw) => raw as { n?: unknown; v?: unknown; p?: unknown })
    .filter((m) => typeof m.n === "string" && m.n in LIMITS && typeof m.v === "number" && Number.isFinite(m.v) && m.v >= 0 && m.v <= LIMITS[m.n])
    .map((m) => {
      const path = typeof m.p === "string" && m.p.startsWith("/") ? cleanText(m.p, 200) || "/" : "/";
      return { id: randomUUID(), path, metric: m.n as string, value: m.v as number, device, connection, lite };
    })
    .filter((row) => !/^\/(admin|portal|api|login)(\/|$)/.test(row.path));
  if (!rows.length) return done();

  try {
    await prisma.speedSample.createMany({ data: rows });
  } catch {
    // Table not migrated yet: never break the site over a measurement.
  }
  return done();
}
