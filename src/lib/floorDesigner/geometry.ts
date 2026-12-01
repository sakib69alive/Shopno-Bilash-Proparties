import { symbolById } from "./symbols";
import type { El, Item, Pt, TextEl, Wall } from "./types";

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const round1 = (n: number) => Math.round(n * 10) / 10;

/** The four corners of a wall as a real shape: its centre line pushed out by half the thickness each side, ends squared off past the end points so corners meet without gaps. */
export function wallPolygon(w: Wall): Pt[] {
  const dx = w.b.x - w.a.x;
  const dy = w.b.y - w.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const h = w.thickness / 2;
  const nx = -uy * h;
  const ny = ux * h;
  const ax = w.a.x - ux * h;
  const ay = w.a.y - uy * h;
  const bx = w.b.x + ux * h;
  const by = w.b.y + uy * h;
  return [
    { x: ax + nx, y: ay + ny },
    { x: bx + nx, y: by + ny },
    { x: bx - nx, y: by - ny },
    { x: ax - nx, y: ay - ny },
  ];
}

export const pointsAttr = (pts: Pt[]) => pts.map((p) => `${round1(p.x)},${round1(p.y)}`).join(" ");

/** Rotates a point about a centre by `deg` (clockwise on screen, since y points down). */
export function rotateAbout(p: Pt, c: Pt, deg: number): Pt {
  const r = rad(deg);
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

/** Approximate width of a text element's longest line, and its height — good enough for selection frames and export bounds. */
export function textSize(t: TextEl): { w: number; h: number; lines: string[] } {
  const lines = t.text.split("\n");
  const per = t.fontSize * (t.bold ? 0.62 : 0.56);
  const w = Math.max(...lines.map((l) => l.length), 1) * per;
  return { w, h: lines.length * t.fontSize * 1.25, lines };
}

/** The text's box in its own (unrotated) coordinates, relative to its anchor. */
export function textBox(t: TextEl): { x0: number; y0: number; w: number; h: number } {
  const { w, h } = textSize(t);
  const x0 = t.align === "left" ? 0 : t.align === "right" ? -w : -w / 2;
  return { x0, y0: -t.fontSize * 0.65, w, h };
}

/** Corners of an element's outline in world space (used for bounds and rubber-band selection). */
export function corners(el: El): Pt[] {
  if (el.type === "wall") return wallPolygon(el);
  if (el.type === "item") {
    const c = { x: el.x, y: el.y };
    return [
      { x: el.x - el.w / 2, y: el.y - el.h / 2 },
      { x: el.x + el.w / 2, y: el.y - el.h / 2 },
      { x: el.x + el.w / 2, y: el.y + el.h / 2 },
      { x: el.x - el.w / 2, y: el.y + el.h / 2 },
    ].map((p) => rotateAbout(p, c, el.rot));
  }
  const b = textBox(el);
  const c = { x: el.x, y: el.y };
  return [
    { x: el.x + b.x0, y: el.y + b.y0 },
    { x: el.x + b.x0 + b.w, y: el.y + b.y0 },
    { x: el.x + b.x0 + b.w, y: el.y + b.y0 + b.h },
    { x: el.x + b.x0, y: el.y + b.y0 + b.h },
  ].map((p) => rotateAbout(p, c, el.rot));
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function boundsOf(els: El[]): Bounds | null {
  const pts = els.flatMap(corners);
  if (pts.length === 0) return null;
  return { x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)) };
}

/** Moves an element by (dx,dy). */
export function moveEl(el: El, dx: number, dy: number): El {
  if (el.type === "wall") return { ...el, a: { x: el.a.x + dx, y: el.a.y + dy }, b: { x: el.b.x + dx, y: el.b.y + dy } };
  return { ...el, x: el.x + dx, y: el.y + dy };
}

export const snapTo = (v: number, grid: number) => Math.round(v / grid) * grid;

/** Snaps the end of a wall being drawn to 15° steps around its start. */
export function snapAngle(from: Pt, to: Pt, step = 15): Pt {
  const d = dist(from, to);
  if (d < 1) return to;
  const a = Math.atan2(to.y - from.y, to.x - from.x);
  const s = rad(step);
  const snapped = Math.round(a / s) * s;
  return { x: from.x + Math.cos(snapped) * d, y: from.y + Math.sin(snapped) * d };
}

/** The nearest existing wall end point within `radius`, if any. */
export function nearestEndpoint(els: El[], p: Pt, radius: number, skipId?: string): Pt | null {
  let best: Pt | null = null;
  let bestD = radius;
  for (const el of els) {
    if (el.type !== "wall" || el.id === skipId) continue;
    for (const e of [el.a, el.b]) {
      const d = dist(e, p);
      if (d <= bestD) {
        bestD = d;
        best = e;
      }
    }
  }
  return best;
}

export const isItem = (e: El): e is Item => e.type === "item";
export const isText = (e: El): e is TextEl => e.type === "text";
export const isWall = (e: El): e is Wall => e.type === "wall";

/** The wall closest to a point (within `maxD` of its centre line), with the closest spot on it and which side the point is on. */
export function nearestWall(els: El[], p: Pt, maxD: number): { wall: Wall; point: Pt; normal: Pt } | null {
  let best: { wall: Wall; point: Pt; normal: Pt } | null = null;
  let bestD = maxD;
  for (const el of els) {
    if (el.type !== "wall") continue;
    const dx = el.b.x - el.a.x;
    const dy = el.b.y - el.a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1) continue;
    const t = Math.max(0, Math.min(1, ((p.x - el.a.x) * dx + (p.y - el.a.y) * dy) / len2));
    const q = { x: el.a.x + dx * t, y: el.a.y + dy * t };
    const d = dist(p, q);
    if (d < bestD) {
      const len = Math.sqrt(len2);
      // Left-hand normal of the wall's direction; flipped when the point is on the other side.
      let nx = -dy / len;
      let ny = dx / len;
      if ((p.x - q.x) * nx + (p.y - q.y) * ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      bestD = d;
      best = { wall: el, point: q, normal: { x: nx, y: ny } };
    }
  }
  return best;
}

export const wallLength = (w: Wall) => dist(w.a, w.b);

/**
 * The wall shapes with proper joints. Where exactly two walls meet at an end (a corner, or a wall carried straight on) their outlines
 * are cut to the mitre, so the corner is one clean shape at any angle. Where three or more meet, or a corner is too sharp to mitre,
 * the ends are squared off past the point (the old way); a free end is left flat, exactly where it was drawn.
 */
export function wallPolygons(els: El[]): Map<string, Pt[]> {
  const TOL = 0.6;
  const walls = els.filter(isWall);
  const out = new Map<string, Pt[]>();
  type End = { w: Wall; end: "a" | "b" };
  const ends: End[] = walls.flatMap((w) => [
    { w, end: "a" as const },
    { w, end: "b" as const },
  ]);
  const unit = (w: Wall) => {
    const dx = w.b.x - w.a.x;
    const dy = w.b.y - w.a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  };
  const meet = (p1: Pt, d1: Pt, p2: Pt, d2: Pt): Pt | null => {
    const den = d1.x * d2.y - d1.y * d2.x;
    if (Math.abs(den) < 1e-6) return null;
    const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / den;
    return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
  };

  // For each wall: its four corners, [aLeft, aRight, bLeft, bRight] ("left" = left of the a→b direction).
  const corners4 = new Map<string, Pt[]>();
  for (const w of walls) {
    const u = unit(w);
    const n = { x: -u.y, y: u.x };
    const h = w.thickness / 2;
    corners4.set(w.id, [
      { x: w.a.x + n.x * h, y: w.a.y + n.y * h },
      { x: w.a.x - n.x * h, y: w.a.y - n.y * h },
      { x: w.b.x + n.x * h, y: w.b.y + n.y * h },
      { x: w.b.x - n.x * h, y: w.b.y - n.y * h },
    ]);
  }
  const slot = (end: "a" | "b", side: "L" | "R") => (end === "a" ? (side === "L" ? 0 : 1) : side === "L" ? 2 : 3);

  for (const e of ends) {
    const p = e.w[e.end];
    const here = ends.filter((o) => dist(o.w[o.end], p) < TOL);
    const c = corners4.get(e.w.id)!;
    if (here.length === 1) continue; // free end: flat
    if (here.length >= 3) {
      // Square the end off past the point.
      const u = unit(e.w);
      const h = e.w.thickness / 2;
      const s = e.end === "a" ? -1 : 1;
      for (const side of ["L", "R"] as const) {
        const i = slot(e.end, side);
        c[i] = { x: c[i].x + u.x * h * s, y: c[i].y + u.y * h * s };
      }
      continue;
    }
    // Exactly two walls meet here. Handle the pair once (from the first of them).
    const other = here.find((o) => o !== e)!;
    if (ends.indexOf(e) > ends.indexOf(other)) continue;
    const dirAway = (x: End) => {
      const u = unit(x.w);
      return x.end === "a" ? u : { x: -u.x, y: -u.y };
    };
    const d1 = dirAway(e);
    const d2 = dirAway(other);
    const h1 = e.w.thickness / 2;
    const h2 = other.w.thickness / 2;
    const n1 = { x: -d1.y, y: d1.x };
    const n2 = { x: -d2.y, y: d2.x };
    const L1 = { x: p.x + n1.x * h1, y: p.y + n1.y * h1 };
    const R1 = { x: p.x - n1.x * h1, y: p.y - n1.y * h1 };
    const L2 = { x: p.x + n2.x * h2, y: p.y + n2.y * h2 };
    const R2 = { x: p.x - n2.x * h2, y: p.y - n2.y * h2 };
    const X = meet(L1, d1, R2, d2); // wall 1's "left" corner, wall 2's "right" corner
    const Y = meet(R1, d1, L2, d2);
    if (!X || !Y || dist(X, p) > 3 * Math.max(h1, h2) || dist(Y, p) > 3 * Math.max(h1, h2)) {
      // Too sharp to mitre: square both ends off.
      for (const x of [e, other]) {
        const u = unit(x.w);
        const h = x.w.thickness / 2;
        const s = x.end === "a" ? -1 : 1;
        const cc = corners4.get(x.w.id)!;
        for (const side of ["L", "R"] as const) {
          const i = slot(x.end, side);
          cc[i] = { x: cc[i].x + u.x * h * s, y: cc[i].y + u.y * h * s };
        }
      }
      continue;
    }
    // "L"/"R" above are relative to the direction AWAY from the point; at a wall's b end that is the opposite of "left of a→b".
    const assign = (x: End, left: Pt, right: Pt) => {
      const cc = corners4.get(x.w.id)!;
      if (x.end === "a") {
        cc[0] = left;
        cc[1] = right;
      } else {
        cc[2] = right;
        cc[3] = left;
      }
    };
    assign(e, X, Y);
    assign(other, Y, X);
  }

  for (const w of walls) {
    const c = corners4.get(w.id)!;
    out.set(w.id, [c[0], c[2], c[3], c[1]]);
  }
  return out;
}

/**
 * Where a door or window sits when it is fixed to a wall: `t` = how far along the wall (0–1), `side` = which side of the wall it
 * opens to. Doors keep their frame edge on the wall's centre line (swing on one side); windows are centred on it.
 */
export function wallFixture(wall: Wall, t: number, side: 1 | -1, w: number, h: number, axis: "bottom" | "middle"): { x: number; y: number; rot: number } {
  const len = wallLength(wall) || 1;
  const ux = (wall.b.x - wall.a.x) / len;
  const uy = (wall.b.y - wall.a.y) / len;
  const margin = len > w ? w / 2 / len : 0.5;
  const tt = Math.min(1 - margin, Math.max(margin, t));
  const nx = -uy * side;
  const ny = ux * side;
  const off = axis === "bottom" ? h / 2 : 0;
  return {
    x: round1(wall.a.x + ux * len * tt + nx * off),
    y: round1(wall.a.y + uy * len * tt + ny * off),
    rot: round1((Math.atan2(nx, -ny) * 180) / Math.PI),
  };
}

/** Where along a wall a point falls (0–1), and which side of it the point is on. */
export function projectOnWall(wall: Wall, p: Pt): { t: number; side: 1 | -1 } {
  const dx = wall.b.x - wall.a.x;
  const dy = wall.b.y - wall.a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = ((p.x - wall.a.x) * dx + (p.y - wall.a.y) * dy) / len2;
  const cross = (p.x - wall.a.x) * -dy + (p.y - wall.a.y) * dx; // dot with the left normal (−dy, dx)
  return { t: Math.min(1, Math.max(0, t)), side: cross >= 0 ? 1 : -1 };
}

/** Puts every door / window that is fixed to a wall back in its place on that wall (after the wall moved or stretched). Returns the same array when nothing changed. */
export function reattach(els: El[]): El[] {
  const walls = new Map(els.filter(isWall).map((w) => [w.id, w]));
  let changed = false;
  const next = els.map((e) => {
    if (e.type !== "item" || !e.wallId) return e;
    const wall = walls.get(e.wallId);
    const axis = symbolById(e.symbol)?.wallAxis;
    if (!wall || !axis || e.t === undefined) {
      changed = true;
      return { ...e, wallId: undefined, t: undefined, side: undefined };
    }
    const f = wallFixture(wall, e.t, e.side ?? 1, e.w, e.h, axis);
    if (f.x === e.x && f.y === e.y && f.rot === e.rot) return e;
    changed = true;
    return { ...e, ...f };
  });
  return changed ? next : els;
}
