/**
 * Reads a whole-floor drawing and works out the building's SLAB: the outer outline, and the empty spaces cut through it
 * (courtyards, light-wells) — so the 3D view can leave them open instead of filling the building in as a solid block.
 *
 * How, in plain terms: the drawing is painted onto a small canvas; every inked pixel is a wall/line. The ink is thickened a little so
 * door gaps close, then everything reachable from the edge of the picture without crossing a wall is "outside". What is left is the
 * building. Inside it, each enclosed empty area is a candidate: if it holds a flat (from the admin's flat marking) it is a flat; if
 * it holds nothing and is big and roundish it is probably a courtyard; if it is long and thin it is probably a corridor. Those are
 * only SUGGESTIONS — the admin ticks the real voids before anything is saved.
 *
 * Browser-only (uses a canvas). Every point it returns is a 0–1 fraction of the drawing, like the flat markers.
 */
import { pointInPolygon } from "@/lib/planRooms";

type Ring = [number, number][];

export interface DetectOptions {
  /** How wide a gap in a wall (a door) is still treated as wall, in pixels of the 520-wide working picture. */
  gap: number;
  /** Smallest empty area worth offering as a void, as a percentage of the whole building. */
  minVoidPct: number;
  /** Parts of the outline thinner than twice this (a road or boundary bar drawn beside the building) are cut off, in working-picture pixels. 0 = keep everything. */
  thin: number;
}

export interface VoidCandidate {
  id: number;
  ring: Ring;
  /** Share of the building's footprint, in percent. */
  areaPct: number;
  /** 1 = a perfect square/disc, near 0 = long and thin. */
  roundness: number;
  /** The detector's guess; the admin has the last word. */
  suggested: boolean;
}

export interface Detection {
  outer: Ring[];
  candidates: VoidCandidate[];
  /** Working-picture size, for drawing the ink preview. */
  width: number;
  height: number;
  /** Black-on-clear preview of what counted as walls (for the admin to eyeball). */
  inkPreview: ImageData;
}

const WORK_WIDTH = 520;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The drawing couldn't be opened."));
    img.src = url;
  });
}

/** Box-thickens a mask by `r` cells in every direction (two cheap passes). */
function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return mask.slice();
  const tmp = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let last = -Infinity;
    for (let x = 0; x < w; x++) if (mask[y * w + x]) last = x, tmp[y * w + x] = 1; else if (x - last <= r) tmp[y * w + x] = 1;
    last = Infinity;
    for (let x = w - 1; x >= 0; x--) if (mask[y * w + x]) last = x; else if (last - x <= r) tmp[y * w + x] = 1;
  }
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let last = -Infinity;
    for (let y = 0; y < h; y++) if (tmp[y * w + x]) last = y, out[y * w + x] = 1; else if (y - last <= r) out[y * w + x] = 1;
    last = Infinity;
    for (let y = h - 1; y >= 0; y--) if (tmp[y * w + x]) last = y; else if (last - y <= r) out[y * w + x] = 1;
  }
  return out;
}

function invert(mask: Uint8Array): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) out[i] = mask[i] ? 0 : 1;
  return out;
}

/** Labels 4-connected regions of `1` cells. Returns the label of every cell (0 = none) and each region's cell count. */
function label(mask: Uint8Array, w: number, h: number): { labels: Int32Array; sizes: number[] } {
  const labels = new Int32Array(w * h);
  const sizes: number[] = [0];
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue;
    const id = sizes.length;
    let count = 0;
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      count++;
      const x = i % w;
      const y = (i - x) / w;
      if (x > 0 && mask[i - 1] && !labels[i - 1]) (labels[i - 1] = id), stack.push(i - 1);
      if (x < w - 1 && mask[i + 1] && !labels[i + 1]) (labels[i + 1] = id), stack.push(i + 1);
      if (y > 0 && mask[i - w] && !labels[i - w]) (labels[i - w] = id), stack.push(i - w);
      if (y < h - 1 && mask[i + w] && !labels[i + w]) (labels[i + w] = id), stack.push(i + w);
    }
    sizes.push(count);
  }
  return { labels, sizes };
}

/** Outlines of a mask as closed loops (cell-corner coordinates). Outer loops run one way, holes the other. */
function traceLoops(mask: Uint8Array, w: number, h: number): { ring: [number, number][]; area: number }[] {
  const key = (x: number, y: number) => y * (w + 1) + x;
  const edges = new Map<number, number[]>();
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const k = key(x1, y1);
    const list = edges.get(k);
    if (list) list.push(key(x2, y2));
    else edges.set(k, [key(x2, y2)]);
  };
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
  }
  const loops: { ring: [number, number][]; area: number }[] = [];
  const xy = (k: number): [number, number] => [k % (w + 1), Math.floor(k / (w + 1))];
  for (const startKey of [...edges.keys()]) {
    while (edges.get(startKey)?.length) {
      const ring: [number, number][] = [];
      let cur = startKey;
      for (;;) {
        ring.push(xy(cur));
        const next = edges.get(cur)?.pop();
        if (next === undefined) break;
        cur = next;
        if (cur === startKey) break;
      }
      if (ring.length < 3) continue;
      let area = 0;
      for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[(i + 1) % ring.length];
        area += x1 * y2 - x2 * y1;
      }
      loops.push({ ring, area: area / 2 });
    }
  }
  return loops;
}

/** Douglas–Peucker: drops points that don't change the shape by more than `eps`. */
function simplify(ring: [number, number][], eps: number): [number, number][] {
  if (ring.length < 5) return ring;
  const keep = new Array(ring.length).fill(false);
  keep[0] = true;
  const dist = (p: [number, number], a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };
  // A closed loop: split at the point farthest from the start, simplify each half.
  let far = 0;
  let best = -1;
  for (let i = 1; i < ring.length; i++) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > best) (best = d), (far = i);
  }
  keep[far] = true;
  const walk = (from: number, to: number) => {
    const stack: [number, number][] = [[from, to]];
    while (stack.length) {
      const [a, b] = stack.pop()!;
      let idx = -1;
      let max = eps;
      for (let i = a + 1; i < b; i++) {
        const d = dist(ring[i], ring[a], ring[b % ring.length]);
        if (d > max) (max = d), (idx = i);
      }
      if (idx >= 0) {
        keep[idx] = true;
        stack.push([a, idx], [idx, b]);
      }
    }
  };
  walk(0, far);
  walk(far, ring.length);
  return ring.filter((_, i) => keep[i]);
}

const toFractions = (ring: [number, number][], w: number, h: number): Ring => ring.map(([x, y]) => [Math.round((x / w) * 10000) / 10000, Math.round((y / h) * 10000) / 10000]);

export async function detectBuildingShape(imageUrl: string, aspect: number, flats: Ring[], opts: DetectOptions): Promise<Detection> {
  const w = WORK_WIDTH;
  const h = Math.max(120, Math.min(900, Math.round(w / aspect)));
  const img = await loadImage(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);

  // Ink: any drawn pixel when the drawing has a transparent background (an SVG), else the darker pixels of a picture.
  let transparent = 0;
  for (let i = 3; i < data.data.length; i += 4) if (data.data[i] < 200) transparent++;
  const hasAlpha = transparent > data.data.length / 4 / 4;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data.data[i * 4];
    const g = data.data[i * 4 + 1];
    const b = data.data[i * 4 + 2];
    const a = data.data[i * 4 + 3];
    ink[i] = hasAlpha ? (a > 60 ? 1 : 0) : (r * 0.3 + g * 0.59 + b * 0.11 < 175 && a > 60 ? 1 : 0);
  }
  const preview = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    preview.data[i * 4 + 3] = ink[i] ? 255 : 0;
  }

  const sealed = dilate(ink, w, h, opts.gap);

  // Outside = everything the border can reach without crossing a wall.
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (i: number) => {
    if (!sealed[i] && !outside[i]) (outside[i] = 1), stack.push(i);
  };
  for (let x = 0; x < w; x++) seed(x), seed((h - 1) * w + x);
  for (let y = 0; y < h; y++) seed(y * w), seed(y * w + w - 1);
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (y > 0) seed(i - w);
    if (y < h - 1) seed(i + w);
  }

  // The building = the biggest non-outside region (stray lettering and dimension lines are smaller pieces).
  const solid = invert(outside);
  const { labels: solidLabels, sizes: solidSizes } = label(solid, w, h);
  let biggest = 1;
  for (let i = 2; i < solidSizes.length; i++) if (solidSizes[i] > solidSizes[biggest]) biggest = i;
  const building = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) building[i] = solidLabels[i] === biggest ? 1 : 0;
  // Undo the thickening on the outer edge so the outline hugs the real walls.
  let footprint = invert(dilate(invert(building), w, h, opts.gap));
  if (opts.thin > 0) {
    // "Opening": shave the outline in, then grow it back — anything thinner than the shave vanishes and does not come back.
    const opened = dilate(invert(dilate(invert(footprint), w, h, opts.thin)), w, h, opts.thin);
    const { labels: openLabels, sizes: openSizes } = label(opened, w, h);
    let main = 1;
    for (let i = 2; i < openSizes.length; i++) if (openSizes[i] > openSizes[main]) main = i;
    if (openSizes.length > 1) footprint = footprint.map((v, i) => (v && openLabels[i] === main ? 1 : 0)) as Uint8Array;
  }
  const footprintCells = footprint.reduce((n, v) => n + v, 0) || 1;

  const loops = traceLoops(footprint, w, h)
    .filter((l) => l.area > 0)
    .sort((a, b) => b.area - a.area);
  // Thin stray pieces (a boundary line, a dimension bar) are not part of the building.
  const outerLoops = loops
    .filter((l) => l.area >= (loops[0]?.area ?? 0) * 0.25)
    .slice(0, 4)
    .map((l) => toFractions(simplify(l.ring, 1.4), w, h));

  // Enclosed empty areas inside the building.
  const empty = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) empty[i] = building[i] && footprint[i] && !sealed[i] ? 1 : 0;
  const { labels, sizes } = label(empty, w, h);
  const boxes = sizes.map(() => ({ x0: w, y0: h, x1: 0, y1: 0 }));
  for (let i = 0; i < w * h; i++) {
    const id = labels[i];
    if (!id) continue;
    const x = i % w;
    const y = (i - x) / w;
    const b = boxes[id];
    if (x < b.x0) b.x0 = x;
    if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y;
    if (y > b.y1) b.y1 = y;
  }

  const candidates: VoidCandidate[] = [];
  for (let id = 1; id < sizes.length; id++) {
    // Size on the footprint scale: a region lost `gap` cells all round when the ink was thickened.
    const grown = sizes[id] + (boxes[id].x1 - boxes[id].x0 + boxes[id].y1 - boxes[id].y0 + 2) * 2 * opts.gap;
    const pct = (grown / footprintCells) * 100;
    if (pct < opts.minVoidPct) continue;

    // Does it hold a flat? Sample the region and ask the flat polygons.
    let inside = 0;
    let samples = 0;
    const b = boxes[id];
    const step = Math.max(1, Math.floor(Math.sqrt(((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)) / 300)));
    for (let y = b.y0; y <= b.y1; y += step) {
      for (let x = b.x0; x <= b.x1; x += step) {
        if (labels[y * w + x] !== id) continue;
        samples++;
        if (flats.some((poly) => pointInPolygon([(x + 0.5) / w, (y + 0.5) / h], poly))) inside++;
      }
    }
    if (samples === 0) continue;
    const overlap = inside / samples;
    if (overlap > 0.2) continue; // it is a flat, not a void

    const region = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) region[i] = labels[i] === id ? 1 : 0;
    const grownRegion = dilate(region, w, h, opts.gap);
    for (let i = 0; i < w * h; i++) if (!building[i]) grownRegion[i] = 0;
    const loop = traceLoops(grownRegion, w, h).filter((l) => l.area > 0).sort((a, c) => c.area - a.area)[0];
    if (!loop) continue;

    const bw = b.x1 - b.x0 + 1;
    const bh = b.y1 - b.y0 + 1;
    const roundness = Math.min(1, sizes[id] / (bw * bh)) * (Math.min(bw, bh) / Math.max(bw, bh));
    candidates.push({ id, ring: toFractions(simplify(loop.ring, 1.2), w, h), areaPct: Math.round(pct * 10) / 10, roundness: Math.round(roundness * 100) / 100, suggested: roundness >= 0.35 && pct >= 2.5 });
  }
  candidates.sort((a, b) => b.areaPct - a.areaPct);

  return { outer: outerLoops, candidates, width: w, height: h, inkPreview: preview };
}
