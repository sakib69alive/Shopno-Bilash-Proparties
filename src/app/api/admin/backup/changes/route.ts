import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getChangeFeed } from "@/lib/changeFeed";

/**
 * What changed since a point in time. The browser's auto-backup polls this; when it returns events it takes a fresh
 * snapshot and files them in that month's change log. Same permission as the backup download itself — events can
 * carry record contents.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (!hasPermission(user.role, "settings.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json(await getChangeFeed(request.nextUrl.searchParams.get("since") ?? ""), { headers: { "Cache-Control": "no-store" } });
}
