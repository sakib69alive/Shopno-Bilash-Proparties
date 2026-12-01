import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { canAccessProject } from "@/lib/projectScope";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { BuildingExplorer } from "@/components/admin/projects/BuildingExplorer";
import { projectRepository } from "@/features/projects/repository";
import { floorRepository } from "@/features/floors/repository";
import { unitRepository } from "@/features/units/repository";
import { customerRepository } from "@/features/customers/repository";
import { shareholderRepository } from "@/features/shareholders/repository";
import { landownerRepository, landownerAllocationRepository } from "@/features/landowners/repository";
import type { B3dData, B3dUnit } from "@/lib/buildingModel/types";

export const dynamic = "force-dynamic";

/** The building as a 3D model: floors stacked from the whole-floor drawings, voids left open, each flat coloured by status or owner. Admin-only — it names owners. */
export default async function ProjectBuilding3dPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "unit.view")) {
    return <div className="p-4 sm:p-6"><PermissionDeniedState description="You don't have permission to view this project's units." /></div>;
  }
  const project = await projectRepository.findById(id);
  if (!project) notFound();
  if (!canAccessProject(user, project.id)) {
    return <div className="p-4 sm:p-6"><PermissionDeniedState description="This project isn't assigned to your account." /></div>;
  }

  const seeCustomers = hasPermission(user.role, "customer.view");
  const seeShareholders = hasPermission(user.role, "shareholder.view");
  const seeLandowners = hasPermission(user.role, "landowner.view");
  const [floors, units, customers, shareholders, landowners, allocations] = await Promise.all([
    floorRepository.list(),
    unitRepository.list(),
    seeCustomers ? customerRepository.list() : Promise.resolve([]),
    seeShareholders ? shareholderRepository.list() : Promise.resolve([]),
    seeLandowners ? landownerRepository.list() : Promise.resolve([]),
    seeLandowners ? landownerAllocationRepository.list() : Promise.resolve([]),
  ]);
  const myFloors = floors.filter((f) => f.projectId === id);
  const floorNumber = new Map(myFloors.map((f) => [f.id, f.floorNumber]));
  const customerName = new Map(customers.map((c) => [c.id, c.name]));
  const shareholderName = new Map(shareholders.map((s) => [s.id, s.name]));
  const landownerName = new Map(landowners.map((l) => [l.id, l.name]));
  const allocationOwner = new Map(allocations.map((a) => [a.id, a.landownerId]));

  const b3dUnits: B3dUnit[] = [];
  for (const u of units.filter((x) => x.projectId === id)) {
    const n = floorNumber.get(u.floorId);
    if (n === undefined) continue;
    let ownerKind: string | undefined;
    let ownerName: string | undefined;
    let ownerKey: string | undefined;
    if (u.customerId) [ownerKind, ownerName, ownerKey] = ["Client", customerName.get(u.customerId), `c:${u.customerId}`];
    else if (u.shareholderId) [ownerKind, ownerName, ownerKey] = ["Shareholder", shareholderName.get(u.shareholderId), `s:${u.shareholderId}`];
    else if (u.landownerAllocationId) {
      const lid = allocationOwner.get(u.landownerAllocationId);
      [ownerKind, ownerName, ownerKey] = ["Landowner", lid ? landownerName.get(lid) : undefined, `l:${lid ?? u.landownerAllocationId}`];
    }
    b3dUnits.push({ id: u.id, number: u.unitNumber, floorNumber: n, status: u.status, sizeSqft: u.sizeSqft, bedrooms: u.bedrooms, bathrooms: u.bathrooms, facing: u.facing, ownerKind, ownerName: ownerName ?? (ownerKind ? "Owner (hidden)" : undefined), ownerKey });
  }

  const floorNumbers = [...new Set([...myFloors.map((f) => f.floorNumber), ...b3dUnits.map((u) => u.floorNumber)])].sort((a, b) => a - b);
  const fallbackFloors = floorNumbers.length ? floorNumbers : Array.from({ length: Math.max(1, project.floorCount) }, (_, i) => i);

  const data: B3dData = {
    projectId: project.id,
    projectName: project.name,
    floors: fallbackFloors,
    units: b3dUnits,
    settings: { northDeg: project.building3d?.northDeg ?? 0, floorHeightFt: project.building3d?.floorHeightFt ?? 10 },
    plans: (project.floorPlans ?? []).filter((p) => p.image).map((p) => ({ id: p.id, name: p.name, image: p.image, aspect: p.aspect, floors: p.floors, areas: p.areas, rooms: p.rooms, slab: p.slab })),
  };

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="max-w-3xl">
        <h2 className="text-h3">3D building</h2>
        <p className="text-body-sm text-fg-muted mt-1.5">The whole building from the floor drawings: open courtyards left open, one floor lifted out at a time, every flat coloured by status or owner. Click a flat to see who owns it and which way it faces, then enter it to see its rooms.</p>
      </div>
      <BuildingExplorer data={data} canEdit={hasPermission(user.role, "project.update")} />
    </div>
  );
}
