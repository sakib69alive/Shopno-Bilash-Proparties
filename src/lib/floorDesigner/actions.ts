import { boundsOf, moveEl, rotateAbout } from "./geometry";
import { uid, type Doc, type El } from "./types";

/** Copies the chosen elements (slightly offset), keeping groups together as new groups. Returns the new document and the copies' ids. */
export function duplicate(doc: Doc, ids: string[], offset = 30): { doc: Doc; ids: string[] } {
  const groupMap = new Map<string, string>();
  const copies: El[] = [];
  for (const el of doc.els) {
    if (!ids.includes(el.id)) continue;
    let groupId = el.groupId;
    if (groupId) {
      if (!groupMap.has(groupId)) groupMap.set(groupId, uid());
      groupId = groupMap.get(groupId);
    }
    const moved = moveEl(el, offset, offset);
    // A copy of a door is a loose copy: it is not fixed to the wall the original is on.
    copies.push({ ...moved, id: uid(), groupId, ...(el.type === "item" ? { wallId: undefined, t: undefined, side: undefined } : {}) } as El);
  }
  return { doc: { ...doc, els: [...doc.els, ...copies] }, ids: copies.map((c) => c.id) };
}

export const remove = (doc: Doc, ids: string[]): Doc => ({ ...doc, els: doc.els.filter((e) => !ids.includes(e.id)) });

export function group(doc: Doc, ids: string[]): Doc {
  if (ids.length < 2) return doc;
  const g = uid();
  return { ...doc, els: doc.els.map((e) => (ids.includes(e.id) ? { ...e, groupId: g } : e)) };
}

export const ungroup = (doc: Doc, ids: string[]): Doc => ({ ...doc, els: doc.els.map((e) => (ids.includes(e.id) && e.groupId ? { ...e, groupId: undefined } : e)) });

export type Order = "forward" | "backward" | "front" | "back";

/** Moves the chosen elements one step (or all the way) towards the front or back, keeping their order among themselves. */
export function reorder(doc: Doc, ids: string[], how: Order): Doc {
  const els = [...doc.els];
  const chosen = els.filter((e) => ids.includes(e.id));
  if (chosen.length === 0) return doc;
  if (how === "front") return { ...doc, els: [...els.filter((e) => !ids.includes(e.id)), ...chosen] };
  if (how === "back") return { ...doc, els: [...chosen, ...els.filter((e) => !ids.includes(e.id))] };
  const out = [...els];
  if (how === "forward") {
    for (let i = out.length - 2; i >= 0; i--) {
      if (ids.includes(out[i].id) && !ids.includes(out[i + 1].id)) [out[i], out[i + 1]] = [out[i + 1], out[i]];
    }
  } else {
    for (let i = 1; i < out.length; i++) {
      if (ids.includes(out[i].id) && !ids.includes(out[i - 1].id)) [out[i], out[i - 1]] = [out[i - 1], out[i]];
    }
  }
  return { ...doc, els: out };
}

export const patchEls = (doc: Doc, ids: string[], fn: (e: El) => El): Doc => ({ ...doc, els: doc.els.map((e) => (ids.includes(e.id) ? fn(e) : e)) });

/** Turns everything chosen by `deg` (clockwise) about the middle of the whole selection — pieces orbit as well as turn, walls swing round. */
export function rotateSelection(doc: Doc, ids: string[], deg: number): Doc {
  const chosen = doc.els.filter((e) => ids.includes(e.id));
  const b = boundsOf(chosen);
  if (!b) return doc;
  const c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  const norm = (n: number) => Math.round((((n % 360) + 360) % 360) * 10) / 10;
  return {
    ...doc,
    els: doc.els.map((e) => {
      if (!ids.includes(e.id)) return e;
      if (e.type === "wall") return { ...e, a: rotateAbout(e.a, c, deg), b: rotateAbout(e.b, c, deg) };
      const p = rotateAbout({ x: e.x, y: e.y }, c, deg);
      // Turning a door or window sets it free of its wall (otherwise it would snap straight back).
      return { ...e, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot: norm(e.rot + deg), ...(e.type === "item" ? { wallId: undefined, t: undefined, side: undefined } : {}) };
    }),
  };
}

const clampScale = (f: number) => Math.min(20, Math.max(0.05, f));

/** Enlarges or shrinks the given elements by `factor` about `c`: positions, sizes, wall thickness and text size all scale together. */
export function scaleEls(els: El[], factor: number, c: { x: number; y: number }): El[] {
  const f = clampScale(factor);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const sp = (p: { x: number; y: number }) => ({ x: r1(c.x + (p.x - c.x) * f), y: r1(c.y + (p.y - c.y) * f) });
  return els.map((e) => {
    if (e.type === "wall") return { ...e, a: sp(e.a), b: sp(e.b), thickness: Math.min(120, Math.max(1, r1(e.thickness * f))) };
    if (e.type === "item") return { ...e, ...sp(e), w: Math.max(2, r1(e.w * f)), h: Math.max(2, r1(e.h * f)) };
    return { ...e, ...sp(e), fontSize: Math.min(800, Math.max(2, r1(e.fontSize * f))) };
  });
}

export function selectionCenter(doc: Doc, ids: string[]): { x: number; y: number } | null {
  const b = boundsOf(doc.els.filter((e) => ids.includes(e.id)));
  return b ? { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 } : null;
}

/** Resizes the whole selection about its middle. */
export function scaleSelection(doc: Doc, ids: string[], factor: number): Doc {
  const c = selectionCenter(doc, ids);
  if (!c) return doc;
  const scaled = new Map(scaleEls(doc.els.filter((e) => ids.includes(e.id)), factor, c).map((e) => [e.id, e]));
  return { ...doc, els: doc.els.map((e) => scaled.get(e.id) ?? e) };
}

export interface StretchRect {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

const inRect = (p: { x: number; y: number }, r: StretchRect) => p.x >= Math.min(r.a.x, r.b.x) && p.x <= Math.max(r.a.x, r.b.x) && p.y >= Math.min(r.a.y, r.b.y) && p.y <= Math.max(r.a.y, r.b.y);

/**
 * "Stretch": move everything inside a window by (dx,dy) WITHOUT resizing anything. A wall with one end in the window gets longer or
 * shorter; a wall wholly inside moves; furniture, doors, windows and text whose centre is inside move along at their own size. This
 * is how a room is made bigger or smaller after it was already furnished.
 */
export function stretchEls(els: El[], rect: StretchRect, dx: number, dy: number): El[] {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return els.map((e) => {
    if (e.type === "wall") {
      const a = inRect(e.a, rect);
      const b = inRect(e.b, rect);
      if (!a && !b) return e;
      return { ...e, a: a ? { x: r1(e.a.x + dx), y: r1(e.a.y + dy) } : e.a, b: b ? { x: r1(e.b.x + dx), y: r1(e.b.y + dy) } : e.b };
    }
    // Doors and windows fixed to a wall follow that wall by themselves.
    if (e.type === "item" && e.wallId) return e;
    return inRect({ x: e.x, y: e.y }, rect) ? { ...e, x: r1(e.x + dx), y: r1(e.y + dy) } : e;
  });
}
