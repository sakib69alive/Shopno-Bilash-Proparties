import type { BuildingSlab, FlatArea } from "@/types/project";
import type { PlanRoom } from "@/lib/planRooms";

export interface B3dPlan {
  id: string;
  name: string;
  image: string;
  aspect: number;
  /** Floor numbers this plan is for; empty = every floor no other plan claims. */
  floors: number[];
  areas: FlatArea[];
  rooms?: PlanRoom[];
  slab?: BuildingSlab;
}

export interface B3dUnit {
  id: string;
  number: string;
  floorNumber: number;
  status: string;
  sizeSqft: number;
  bedrooms: number;
  bathrooms: number;
  facing?: string;
  /** Who owns it, if anyone: "Client" / "Shareholder" / "Landowner" and their name. */
  ownerKind?: string;
  ownerName?: string;
  ownerKey?: string;
}

export interface B3dData {
  projectId: string;
  projectName: string;
  plans: B3dPlan[];
  /** Every floor of the building, lowest first (ground = 0). */
  floors: number[];
  units: B3dUnit[];
  settings: { northDeg: number; floorHeightFt: number };
}

export const FACING_BEARING: Record<string, number> = {
  north: 0,
  "north-east": 45,
  east: 90,
  "south-east": 135,
  south: 180,
  "south-west": 225,
  west: 270,
  "north-west": 315,
};

export const facingLabel = (f?: string) => (f ? f.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("-") : "");

export type StatusGroup = "available" | "held" | "sold" | "other";
export function statusGroup(status: string): StatusGroup {
  if (status === "available") return "available";
  if (["reserved", "booked", "under-agreement", "on-hold"].includes(status)) return "held";
  if (["sold", "transferred", "allocated"].includes(status)) return "sold";
  return "other";
}
