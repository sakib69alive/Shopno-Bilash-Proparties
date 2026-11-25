import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { STAFF_ROLES } from "@/config/roles";
import { canAccessProject } from "@/lib/projectScope";
import { getSimbaStatus } from "@/features/simba/status";
import { getSimbaAttention, getSimbaSampleIds } from "@/features/simba/attention";
import { getSimbaBriefing } from "@/features/simba/briefing";
import { hasPermission } from "@/lib/permissions";

/** Live setup status for Simba, the admin helper. Staff only; read-only. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (!STAFF_ROLES.includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const project = new URL(request.url).searchParams.get("project") ?? undefined;
  // A project this person is not assigned to is simply left out.
  const allowed = project && canAccessProject(user, project) ? project : undefined;
  // The money briefing is only for roles that may see finance; everyone else simply gets no briefing tab.
  const wantsMoney = hasPermission(user.role, "finance.view");
  const [status, attention, ids, briefing] = await Promise.all([
    getSimbaStatus(allowed),
    getSimbaAttention(),
    getSimbaSampleIds(),
    wantsMoney ? getSimbaBriefing(user, allowed).catch(() => null) : Promise.resolve(null),
  ]);
  return NextResponse.json({ ...status, attention, ids, briefing }, { headers: { "Cache-Control": "no-store" } });
}
