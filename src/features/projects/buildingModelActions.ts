"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { canAccessProject } from "@/lib/projectScope";
import { recordAuditEvent } from "@/features/audit/repository";
import { projectRepository } from "@/features/projects/repository";
import type { Building3dSettings, BuildingSlab } from "@/types/project";

type Ring = [number, number][];

function cleanRings(input: unknown, max: number): Ring[] {
  if (!Array.isArray(input)) return [];
  const rings: Ring[] = [];
  for (const raw of input.slice(0, max)) {
    if (!Array.isArray(raw)) continue;
    const ring = raw
      .slice(0, 2000)
      .map((p) => (Array.isArray(p) ? ([Number(p[0]), Number(p[1])] as [number, number]) : null))
      .filter((p): p is [number, number] => p !== null && Number.isFinite(p[0]) && Number.isFinite(p[1]))
      .map((p) => [Math.round(Math.min(1, Math.max(0, p[0])) * 10000) / 10000, Math.round(Math.min(1, Math.max(0, p[1])) * 10000) / 10000] as [number, number]);
    if (ring.length >= 3) rings.push(ring);
  }
  return rings;
}

/**
 * Admin → project → 3D building → "Save the building shape": stores the outline and voids the admin confirmed for ONE floor plan,
 * plus the project's compass bearing and floor height. Touches nothing else of the plans.
 */
export async function saveBuildingShapeAction(
  projectId: string,
  planId: string,
  slabRaw: unknown,
  settingsRaw: unknown,
): Promise<{ error?: string; saved?: boolean }> {
  try {
    const user = await getCurrentUser();
    if (!user || !hasPermission(user.role, "project.update")) return { error: "You don't have permission to change this project." };
    if (!canAccessProject(user, projectId)) return { error: "This project isn't assigned to your account." };
    const project = await projectRepository.findById(projectId);
    const plan = project?.floorPlans?.find((p) => p.id === planId);
    if (!project || !plan) return { error: "That floor plan no longer exists." };

    const raw = (slabRaw ?? {}) as Partial<Record<keyof BuildingSlab, unknown>>;
    const outer = cleanRings(raw.outer, 6);
    if (outer.length === 0) return { error: "No building outline was found — run the detection first." };
    const slab: BuildingSlab = { outer, voids: cleanRings(raw.voids, 30) };

    const s = (settingsRaw ?? {}) as Partial<Building3dSettings>;
    const north = Number(s.northDeg);
    const height = Number(s.floorHeightFt);
    const building3d: Building3dSettings = {
      northDeg: Number.isFinite(north) ? Math.round((((north % 360) + 360) % 360) * 10) / 10 : 0,
      floorHeightFt: Number.isFinite(height) ? Math.min(30, Math.max(6, Math.round(height * 10) / 10)) : 10,
    };

    const floorPlans = (project.floorPlans ?? []).map((p) => (p.id === planId ? { ...p, slab } : p));
    await projectRepository.update(projectId, { floorPlans, building3d, updatedBy: user.id, updatedAt: new Date().toISOString() });
    await recordAuditEvent({ actorUserId: user.id, action: "project.building3d.update", entityType: "Project", entityId: projectId, projectId });
    revalidatePath(`/admin/projects/${projectId}/building-3d`);
    return { saved: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't save the building shape." };
  }
}
