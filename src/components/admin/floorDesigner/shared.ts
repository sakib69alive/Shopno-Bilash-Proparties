import type { El, Pt } from "@/lib/floorDesigner/types";

export type Tool = "select" | "wall" | "rect" | "text" | "pan" | "background" | "stretch";

export interface View {
  /** Screen position of world (0,0), in pixels. */
  px: number;
  py: number;
  /** Pixels per cm. */
  k: number;
}

export interface DesignerSettings {
  grid: boolean;
  angle: boolean;
  wallThickness: number;
  lockAspect: boolean;
  showGrid: boolean;
}

export const DEFAULT_SETTINGS: DesignerSettings = { grid: true, angle: true, wallThickness: 15, lockAspect: true, showGrid: true };
export const GRID = 10;

/** Ids of the selection plus everything grouped with them. */
export function withGroups(els: El[], ids: string[]): string[] {
  const groups = new Set(els.filter((e) => ids.includes(e.id) && e.groupId).map((e) => e.groupId));
  return els.filter((e) => ids.includes(e.id) || (e.groupId && groups.has(e.groupId))).map((e) => e.id);
}

export const toWorld = (v: View, sx: number, sy: number): Pt => ({ x: (sx - v.px) / v.k, y: (sy - v.py) / v.k });
