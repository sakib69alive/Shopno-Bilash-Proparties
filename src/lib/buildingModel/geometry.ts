import * as THREE from "three";
import { polygonCentroid } from "@/lib/planRooms";
import type { B3dPlan } from "./types";

export type Pt = [number, number];
/** The drawing is always 100 world units wide; its height follows its proportions. */
export const W = 100;

/** A drawing point (0–1 fractions) → shape coordinates: x across, and −z down the drawing (the shape is laid flat afterwards). */
export const shapePt = ([u, v]: Pt, aspect: number): THREE.Vector2 => new THREE.Vector2((u - 0.5) * W, -((v - 0.5) * W) / aspect);
export const makeShape = (ring: Pt[], aspect: number) => new THREE.Shape(ring.map((p) => shapePt(p, aspect)));
export const ringCentroid = (ring: Pt[]): Pt => polygonCentroid(ring);

export function pointIn([x, y]: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Extruded, laid flat, base at y = 0, rising by `depth`. */
export function extrude(shape: THREE.Shape, depth: number): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** The building's outline rings, minus small separate pieces (a road or boundary bar that came with the PDF). */
export function slabOuterRings(plan: B3dPlan): Pt[][] {
  const rings = (plan.slab?.outer ?? []) as Pt[][];
  const area = (ring: Pt[]) => Math.abs(ring.reduce((sum, [x1, y1], i) => sum + (x1 * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y1), 0)) / 2;
  const biggest = Math.max(0, ...rings.map(area));
  return rings.filter((r) => area(r) >= biggest * 0.25);
}

/** The slab as shapes: the saved outline with its voids cut out — or, before anything is saved, a plain box around the marked flats. */
export function slabShapes(plan: B3dPlan): THREE.Shape[] {
  const aspect = plan.aspect;
  if (plan.slab && plan.slab.outer.length) {
    const outer = slabOuterRings(plan);
    const shapes = outer.map((ring) => makeShape(ring as Pt[], aspect));
    for (const hole of plan.slab.voids) {
      const c = ringCentroid(hole as Pt[]);
      const index = outer.findIndex((ring) => pointIn(c, ring as Pt[]));
      (shapes[index >= 0 ? index : 0] ?? shapes[0]).holes.push(new THREE.Path(hole.map((p) => shapePt(p as Pt, aspect))));
    }
    return shapes;
  }
  const pts = plan.areas.flatMap((a) => a.points as Pt[]);
  if (pts.length === 0) return [makeShape([[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]], aspect)];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 0.02, Math.max(...xs) + 0.02, Math.min(...ys) - 0.02, Math.max(...ys) + 0.02];
  return [makeShape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], aspect)];
}

/** Concatenates several geometries so a multi-piece outline draws as one mesh. */
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (list.length === 1) return list[0];
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let offset = 0;
  for (const g of list) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const index = g.getIndex();
    if (index) for (let i = 0; i < index.count; i++) idx.push(index.getX(i) + offset);
    else for (let i = 0; i < p.count; i++) idx.push(i + offset);
    offset += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

/** Where the building sits on its drawing, in world units: centre and size (the slab outline, or the marked flats before one is saved). */
export function footprintBox(plan: B3dPlan): { cx: number; cz: number; w: number; d: number } {
  const rings = plan.slab?.outer.length ? slabOuterRings(plan) : [plan.areas.flatMap((a) => a.points as Pt[])];
  const pts = rings.flat();
  if (pts.length === 0) return { cx: 0, cz: 0, w: W * 0.7, d: (W * 0.7) / plan.aspect };
  const us = pts.map((p) => p[0]);
  const vs = pts.map((p) => p[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  return { cx: ((u0 + u1) / 2 - 0.5) * W, cz: (((v0 + v1) / 2 - 0.5) * W) / plan.aspect, w: (u1 - u0) * W, d: ((v1 - v0) * W) / plan.aspect };
}
