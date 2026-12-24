import { boundsOf, pointsAttr, rad, round1, textBox, textSize, wallLength, wallPolygon, wallPolygons } from "./geometry";
import { INK, type CustomSymbol, type Doc, type El, type Item, type Pt, type TextEl, type Wall } from "./types";
import { symbolById } from "./symbols";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function symbolFor(item: Item, custom: CustomSymbol[]): { w: number; h: number; markup: string } | undefined {
  const built = symbolById(item.symbol);
  if (built) return built;
  return custom.find((c) => c.id === item.symbol);
}

/** How high up a thing is drawn: the floor itself (tiles, grass, courts, parking marks), then carpets and mats on it, then everything that stands on those. */
function layer(el: El): number {
  if (el.type !== "item") return 2;
  if (/^(tile-|court-)|^(lawn|park-bay|park-accessible|park-row)$/.test(el.symbol)) return 0;
  return /^rug-|^(prayer|door|yoga)-mat$/.test(el.symbol) ? 1 : 2;
}

/** Back-to-front drawing order. A carpet added after the bed still goes under it; otherwise the order things were added is kept. */
export const paintOrder = (els: El[]): El[] => [...els].sort((a, b) => layer(a) - layer(b));

/** Transform that puts a symbol's native box (0,0,sw,sh) at the item's centre, size, rotation and flip. */
/** The stretches of a wall (distance from its first end, in cm) taken up by doors and windows sitting in it. */
function openingsIn(wall: Wall, items: Item[]): [number, number][] {
  const len = wallLength(wall);
  if (len < 1) return [];
  const ux = (wall.b.x - wall.a.x) / len;
  const uy = (wall.b.y - wall.a.y) / len;
  const found: [number, number][] = [];
  for (const it of items) {
    const axis = symbolById(it.symbol)?.wallAxis;
    if (!axis) continue;
    // The point of the symbol that sits on the wall's centre line: its bottom edge for a door, its middle for a window.
    const r = rad(it.rot);
    const off = axis === "bottom" ? it.h / 2 : 0;
    const px = it.x - Math.sin(r) * off;
    const py = it.y + Math.cos(r) * off;
    const along = (px - wall.a.x) * ux + (py - wall.a.y) * uy;
    const across = Math.abs(-(px - wall.a.x) * uy + (py - wall.a.y) * ux);
    if (across > wall.thickness / 2 + 6 || along < -it.w / 2 || along > len + it.w / 2) continue;
    found.push([along - it.w / 2, along + it.w / 2]);
  }
  found.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const g of found) {
    const last = merged[merged.length - 1];
    if (last && g[0] <= last[1]) last[1] = Math.max(last[1], g[1]);
    else merged.push([g[0], g[1]]);
  }
  return merged;
}

/** A wall's outline cut into the solid pieces between its openings (so a door or window is a real gap, not a white patch painted over the wall). */
function wallPieces(wall: Wall, poly: Pt[], items: Item[]): Pt[][] {
  const len = wallLength(wall);
  const gaps = openingsIn(wall, items);
  if (gaps.length === 0 || len < 1) return [poly];
  const [aL, bL, bR, aR] = poly;
  const at = (p: Pt, q: Pt, s: number): Pt => ({ x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s });
  const pieces: Pt[][] = [];
  let from = 0;
  const cut = (a: number, b: number) => {
    if (b - a < 1) return;
    const s0 = Math.max(0, a) / len;
    const s1 = Math.min(len, b) / len;
    pieces.push([at(aL, bL, s0), at(aL, bL, s1), at(aR, bR, s1), at(aR, bR, s0)]);
  };
  for (const [g0, g1] of gaps) {
    cut(from, Math.min(len, g0));
    from = Math.max(from, g1);
  }
  cut(from, len);
  return pieces;
}

export function itemTransform(item: Item, sw: number, sh: number): string {
  const sx = (item.w / sw) * (item.flipX ? -1 : 1);
  const sy = item.h / sh;
  return `translate(${round1(item.x)} ${round1(item.y)}) rotate(${round1(item.rot)}) scale(${+sx.toFixed(4)} ${+sy.toFixed(4)}) translate(${-sw / 2} ${-sh / 2})`;
}

export function textLines(t: TextEl): string[] {
  return textSize(t).lines;
}

export function textMarkup(t: TextEl): string {
  const anchor = t.align === "left" ? "start" : t.align === "right" ? "end" : "middle";
  const lines = textLines(t);
  const body = lines.map((line, i) => `<tspan x="${round1(t.x)}" dy="${i === 0 ? "0.35em" : "1.25em"}">${esc(line) || " "}</tspan>`).join("");
  return `<text x="${round1(t.x)}" y="${round1(t.y)}" font-family="${esc(t.fontFamily)}" font-size="${t.fontSize}" font-weight="${t.bold ? 700 : 400}" text-anchor="${anchor}" fill="${esc(t.color)}"${t.rot ? ` transform="rotate(${round1(t.rot)} ${round1(t.x)} ${round1(t.y)})"` : ""}>${body}</text>`;
}

export interface ExportOptions {
  /** Leave text out — for the website's blueprint upload, which refuses <text>. */
  omitText?: boolean;
  /** Furniture and symbols as outlines only (no white fill). On the client app's blue sheet a white fill turns into a solid black block that hides the drawing inside it. */
  outlineOnly?: boolean;
  padding?: number;
}

/**
 * The finished plan as a standalone SVG: walls as filled polygons, symbols as <g> groups (vector, never rasterised), text as
 * real <text>. Transparent background; the reference picture/PDF is never part of it. One coordinate system (centimetres,
 * origin at the top-left of the drawing's bounds), every element its own <g> with an id so it stays editable.
 */
export function exportSvg(doc: Doc, opts: ExportOptions = {}): string {
  const els = paintOrder(doc.els.filter((e) => !(opts.omitText && e.type === "text")));
  const b = boundsOf(els);
  const pad = opts.padding ?? 30;
  const x0 = b ? Math.floor(b.x0 - pad) : 0;
  const y0 = b ? Math.floor(b.y0 - pad) : 0;
  const w = b ? Math.ceil(b.x1 - b.x0 + pad * 2) : 100;
  const h = b ? Math.ceil(b.y1 - b.y0 + pad * 2) : 100;

  const used = new Set<string>();
  const wallShapes = wallPolygons(els);
  const parts: string[] = [];
  for (const el of els) {
    const group = el.groupId ? ` data-group="${esc(el.groupId)}"` : "";
    if (el.type === "wall") {
      const outline = wallShapes.get(el.id) ?? wallPolygon(el);
      // Website style: doors and windows are real gaps in the wall (the white "cut" patches are left out below).
      const pieces = opts.outlineOnly ? wallPieces(el, outline, els.filter((x): x is Item => x.type === "item")) : [outline];
      pieces.forEach((piece, n) => parts.push(`<polygon id="wall-${el.id}${n ? "-" + n : ""}" data-type="wall" data-thickness="${round1(el.thickness)}" points="${pointsAttr(piece)}" fill="${INK}"${group}/>`));
    } else if (el.type === "item") {
      const sym = symbolFor(el, doc.customSymbols);
      if (!sym) continue;
      used.add(el.symbol);
      parts.push(`<g id="item-${el.id}" data-type="symbol" data-symbol="${esc(el.symbol)}" transform="${itemTransform(el, sym.w, sym.h)}"${group}>${opts.outlineOnly ? sym.markup.replace(/<rect[^>]*fill="#fff" stroke="none"[^>]*\/>/g, "").replace(/fill="#fff" stroke="#/g, 'fill="none" stroke="#') : sym.markup}</g>`);
    } else {
      parts.push(`<g id="text-${el.id}" data-type="text"${group}>${textMarkup(el)}</g>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}" data-units="cm">\n<title>Floor plan</title>\n${parts.join("\n")}\n</svg>\n`;
}

export { textBox };
