import type { Unit } from "./units";
import type { PlanRoom, PlanRooms } from "@/lib/planRooms";

function room(id: string, label: string, type: PlanRoom["type"], x1: number, y1: number, x2: number, y2: number): PlanRoom {
  return {
    id, label, type,
    points: [[x1 / 760, y1 / 1000], [x2 / 760, y1 / 1000], [x2 / 760, y2 / 1000], [x1 / 760, y2 / 1000]],
  };
}

// Trace the shipped 760 × 1000 example drawing for existing demo records.
const threeBedroom: PlanRooms = {
  aspect: 760 / 1000,
  rooms: [
    room("bed-1", "Bedroom 1", "bedroom", 46, 46, 294, 324),
    room("bed-2", "Bedroom 2", "bedroom", 46, 336, 294, 554),
    room("bed-3", "Bedroom 3", "bedroom", 46, 566, 294, 754),
    room("living", "Living area", "living", 406, 46, 714, 552),
    room("dining", "Dining area", "dining", 322, 644, 714, 793),
    room("kitchen", "Kitchen", "kitchen", 322, 794, 714, 954),
    room("balcony-1", "Balcony 1", "balcony", 723, 61, 757, 279),
    room("balcony-2", "Balcony 2", "balcony", 723, 641, 757, 879),
  ],
};

export function demoUnitPlanRooms(unit: Unit): PlanRooms | undefined {
  if (unit.floorPlanRooms || unit.floorPlanFlat) return;
  if (unit.floorPlan?.src === "/uploads/demo/plan-3bed.svg") return threeBedroom;
}
