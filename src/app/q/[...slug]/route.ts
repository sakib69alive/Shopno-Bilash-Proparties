import { NextResponse, type NextRequest } from "next/server";
import { cleanQrLabel } from "@/features/visitors/classify";

/**
 * The address printed inside every QR code from Admin → QR codes:
 * `/q/<label>` (home page) or `/q/<label>/<page>` (e.g. `/q/flyer/projects`).
 * It forwards to that page with `?qr=<label>`, which `VisitTracker` records
 * as a QR-code visit and then removes from the address bar. The destination
 * is always a path on this same site — never an outside address.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string[] }> }) {
  const [first = "", ...rest] = (await params).slug;
  const label = cleanQrLabel(first) || "qr";
  const page = rest.map((part) => part.replace(/[^a-zA-Z0-9-_]/g, "")).filter(Boolean).join("/");
  const target = new URL(`/${page}`, request.url);
  target.searchParams.set("qr", label);
  return NextResponse.redirect(target, { status: 302, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
