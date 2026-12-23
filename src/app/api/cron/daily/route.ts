import { createHmac, timingSafeEqual } from "node:crypto";
import { takeBurst } from "@/lib/auth/rateLimiter";
import { sendDailySummary } from "@/lib/notify";

/** Called each morning by netlify/functions/daily-summary.mjs, which proves itself with a value only the server can make. */
export async function POST(request: Request) {
  const secret = process.env.AUTH_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(secret ? `Bearer ${createHmac("sha256", secret).update("daily-summary").digest("hex")}` : "");
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response("Not found", { status: 404 });
  // Once a day, however often the timer fires.
  if (!(await takeBurst("mail:daily", 1, 20 * 3_600_000))) return Response.json({ result: "already" });
  return Response.json({ result: await sendDailySummary() });
}

export const dynamic = "force-dynamic";
