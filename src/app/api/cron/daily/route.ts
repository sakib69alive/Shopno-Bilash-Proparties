import { createHmac, timingSafeEqual } from "node:crypto";
import { runMorningEmail } from "@/lib/notify";

/** Called through the morning by netlify/functions/daily-summary.mjs, which proves itself with a value only the server can make. */
export async function POST(request: Request) {
  const secret = process.env.AUTH_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(secret ? `Bearer ${createHmac("sha256", secret).update("daily-summary").digest("hex")}` : "");
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response("Not found", { status: 404 });
  return Response.json({ result: await runMorningEmail() });
}

export const dynamic = "force-dynamic";
