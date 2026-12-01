import { INK } from "./types";

/**
 * The built-in library: top-view architectural symbols drawn as real SVG vectors (no emoji, no icon fonts). Each symbol is
 * drawn in its own box of `w` × `h` centimetres at 1:1; the editor scales it to whatever size the user picks. Bodies are
 * filled white so a piece hides the wall or drawing behind it, like a normal plan.
 */
export interface SymbolDef {
  id: string;
  name: string;
  category: string;
  w: number;
  h: number;
  markup: string;
  /** Extra words the search also matches. */
  keywords?: string;
  /** Doors and windows sit IN a wall: where the wall's centre line runs through the symbol — the bottom edge (door, swing above) or the middle (window). They snap onto the nearest wall when placed. */
  wallAxis?: "bottom" | "middle";
}

const S = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
const r = (x: number, y: number, w: number, h: number, rx = 0, fill = "#fff") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${S}/>`;
const l = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${S}/>`;
const c = (cx: number, cy: number, rr: number, fill = "#fff") => `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${fill}" ${S}/>`;
const e = (cx: number, cy: number, rx: number, ry: number, fill = "#fff", extra = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${S} ${extra}/>`;
const p = (d: string, fill = "none") => `<path d="${d}" fill="${fill}" ${S}/>`;
const cut = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="none"/>`;

// ---------- bedroom ----------
function bed(w: number, h: number, pillows: number): string {
  const pw = (w - 16 - (pillows - 1) * 6) / pillows;
  let s = r(0, 0, w, h, 5) + r(4, 12, w - 8, h - 16, 4);
  for (let i = 0; i < pillows; i++) s += r(8 + i * (pw + 6), 17, pw, 30, 8);
  s += l(4, h * 0.46, w - 4, h * 0.46) + p(`M4 ${h * 0.46} q${(w - 8) / 4} 14 ${(w - 8) / 2} 0 t${(w - 8) / 2} 0`);
  return s;
}

// ---------- living ----------
function sofa(w: number, h: number, seats: number): string {
  const arm = 14;
  const back = 22;
  const cw = (w - arm * 2) / seats;
  let s = r(0, 0, w, h, 7) + r(arm, back, w - arm * 2, h - back - 3, 4);
  for (let i = 1; i < seats; i++) s += l(arm + i * cw, back, arm + i * cw, h - 3);
  s += r(0, 0, arm, h, 6) + r(w - arm, 0, arm, h, 6) + r(arm, 0, w - arm * 2, back, 5);
  return s;
}

function stairsStraight(w: number, h: number, treads: number): string {
  let s = r(0, 0, w, h, 0);
  const step = h / treads;
  for (let i = 1; i < treads; i++) s += l(0, i * step, w, i * step);
  const cx = w / 2;
  s += l(cx, h - 14, cx, 18) + p(`M${cx - 8} 30 L${cx} 16 L${cx + 8} 30`);
  return s;
}

const DOOR_CUT_H = 16;

export const SYMBOLS: SymbolDef[] = [
  // ===== Bedroom =====
  { id: "bed-single", name: "Single bed", category: "Bedroom", w: 100, h: 200, markup: bed(100, 200, 1), keywords: "bed sleep" },
  { id: "bed-double", name: "Double bed", category: "Bedroom", w: 150, h: 200, markup: bed(150, 200, 2), keywords: "bed sleep queen" },
  { id: "bed-king", name: "King bed", category: "Bedroom", w: 180, h: 200, markup: bed(180, 200, 2), keywords: "bed sleep" },
  { id: "pillows", name: "Pillows", category: "Bedroom", w: 120, h: 36, markup: r(0, 0, 56, 36, 10) + r(64, 0, 56, 36, 10) + p("M8 18 q20 -8 40 0") + p("M72 18 q20 -8 40 0") },
  { id: "wardrobe", name: "Wardrobe", category: "Bedroom", w: 150, h: 60, markup: r(0, 0, 150, 60) + l(75, 0, 75, 60) + r(6, 6, 63, 48, 0, "none") + r(81, 6, 63, 48, 0, "none") + l(66, 26, 66, 36) + l(84, 26, 84, 36), keywords: "closet cupboard" },
  { id: "dressing-table", name: "Dressing table", category: "Bedroom", w: 120, h: 72, markup: r(0, 0, 120, 44) + r(30, 4, 60, 8, 2, "none") + c(60, 58, 12) + l(0, 22, 120, 22), keywords: "vanity mirror" },
  { id: "side-table", name: "Side table", category: "Bedroom", w: 45, h: 45, markup: r(0, 0, 45, 45, 3) + c(22.5, 22.5, 12) + c(22.5, 22.5, 4), keywords: "bedside nightstand" },

  // ===== Kitchen =====
  { id: "kitchen-cabinets", name: "Kitchen cabinets", category: "Kitchen", w: 240, h: 60, markup: r(0, 0, 240, 60) + [60, 120, 180].map((x) => l(x, 0, x, 60)).join("") + [0, 60, 120, 180].map((x) => l(x + 8, 50, x + 52, 50)).join(""), keywords: "cupboard" },
  { id: "kitchen-counter", name: "Kitchen counter", category: "Kitchen", w: 200, h: 60, markup: r(0, 0, 200, 60) + r(4, 4, 192, 40, 0, "none") + l(0, 52, 200, 52) },
  { id: "sink", name: "Sink", category: "Kitchen", w: 90, h: 55, markup: r(0, 0, 90, 55) + r(8, 12, 34, 35, 6) + r(48, 12, 34, 35, 6) + c(45, 6, 3, INK) + c(25, 30, 2) + c(65, 30, 2), keywords: "kitchen basin" },
  { id: "stove", name: "Gas stove / cooktop", category: "Kitchen", w: 60, h: 60, markup: r(0, 0, 60, 60, 3) + c(17, 17, 9) + c(17, 17, 4) + c(43, 17, 7) + c(43, 17, 3) + c(17, 43, 7) + c(17, 43, 3) + c(43, 43, 9) + c(43, 43, 4), keywords: "burner hob" },
  { id: "oven", name: "Oven", category: "Kitchen", w: 60, h: 60, markup: r(0, 0, 60, 60, 3) + r(7, 14, 46, 40, 2, "none") + r(13, 22, 34, 26, 1, "none") + c(14, 7, 2.5) + c(30, 7, 2.5) + c(46, 7, 2.5) },
  { id: "fridge", name: "Refrigerator", category: "Kitchen", w: 70, h: 70, markup: r(0, 0, 70, 70, 3) + l(0, 22, 70, 22) + l(12, 30, 12, 50) + l(12, 10, 12, 16) + p("M58 35 l6 6 m-6 0 l6 -6"), keywords: "fridge freezer" },
  { id: "dishwasher", name: "Dishwasher", category: "Kitchen", w: 60, h: 60, markup: r(0, 0, 60, 60, 3) + r(6, 12, 48, 42, 2, "none") + l(12, 6, 48, 6) + p("M16 42 a14 14 0 0 1 28 0") + l(30, 28, 30, 42) },

  // ===== Living & dining =====
  { id: "sofa-2", name: "Sofa — 2 seat", category: "Living & Dining", w: 160, h: 85, markup: sofa(160, 85, 2), keywords: "couch loveseat" },
  { id: "sofa-3", name: "Sofa — 3 seat", category: "Living & Dining", w: 215, h: 90, markup: sofa(215, 90, 3), keywords: "couch" },
  {
    id: "sofa-l",
    name: "Sofa — L shaped",
    category: "Living & Dining",
    w: 260,
    h: 170,
    markup: p("M0 0 H260 V88 H100 V170 H0 Z", "#fff") + p("M14 22 H246 V76 H86 V156 H14 Z") + l(86, 22, 86, 76) + l(170, 22, 170, 76) + l(14, 100, 86, 100) + l(14, 128, 86, 128),
    keywords: "couch sectional corner",
  },
  { id: "center-table", name: "Center table", category: "Living & Dining", w: 110, h: 60, markup: r(0, 0, 110, 60, 10) + r(8, 8, 94, 44, 6, "none"), keywords: "coffee table" },
  { id: "tv-cabinet", name: "TV cabinet", category: "Living & Dining", w: 160, h: 40, markup: r(0, 0, 160, 40) + r(30, 6, 100, 6, 1, "none") + l(53, 12, 53, 40) + l(107, 12, 107, 40), keywords: "television console" },
  { id: "dining-table", name: "Dining table", category: "Living & Dining", w: 160, h: 90, markup: r(0, 0, 160, 90, 8) + r(8, 8, 144, 74, 5, "none") },
  { id: "dining-chair", name: "Dining chair", category: "Living & Dining", w: 45, h: 45, markup: r(3, 8, 39, 35, 7) + r(3, 0, 39, 9, 4), keywords: "seat" },

  // ===== Bathroom =====
  { id: "toilet", name: "Toilet", category: "Bathroom", w: 40, h: 70, markup: r(5, 0, 30, 18, 3) + p("M8 18 H32 C40 30 36 66 20 68 C4 66 0 30 8 18 Z") + e(20, 44, 11, 17, "none"), keywords: "wc commode" },
  { id: "wash-basin", name: "Wash basin", category: "Bathroom", w: 55, h: 45, markup: r(0, 0, 55, 45, 8) + e(27.5, 25, 19, 14, "none") + c(27.5, 7, 3, INK) + c(27.5, 25, 2), keywords: "sink basin" },
  { id: "shower", name: "Shower", category: "Bathroom", w: 90, h: 90, markup: r(0, 0, 90, 90) + l(0, 0, 90, 90) + l(90, 0, 0, 90) + c(45, 45, 5) + c(14, 14, 7, "none"), keywords: "cubicle" },
  { id: "bathtub", name: "Bathtub", category: "Bathroom", w: 170, h: 75, markup: r(0, 0, 170, 75, 10) + r(8, 8, 154, 59, 24, "none") + c(22, 37.5, 4) + c(148, 20, 3, INK), keywords: "bath tub" },

  // ===== Other objects =====
  { id: "desk", name: "Desk", category: "Other Objects", w: 140, h: 70, markup: r(0, 0, 140, 70) + r(96, 0, 44, 70, 0, "none") + l(96, 23, 140, 23) + l(96, 46, 140, 46) + r(8, 8, 60, 6, 1, "none"), keywords: "table study office" },
  { id: "office-chair", name: "Office chair", category: "Other Objects", w: 55, h: 55, markup: c(27.5, 30, 22) + c(27.5, 30, 12, "none") + r(8, 2, 39, 10, 5), keywords: "swivel seat" },
  { id: "bookshelf", name: "Bookshelf", category: "Other Objects", w: 100, h: 30, markup: r(0, 0, 100, 30) + [20, 40, 60, 80].map((x) => l(x, 0, x, 30)).join("") + l(0, 15, 100, 15), keywords: "books shelf" },
  { id: "shoe-rack", name: "Shoe rack", category: "Other Objects", w: 80, h: 30, markup: r(0, 0, 80, 30) + [10, 20, 30, 40, 50, 60, 70].map((x) => l(x, 3, x - 6, 27)).join("") },
  { id: "washing-machine", name: "Washing machine", category: "Other Objects", w: 60, h: 60, markup: r(0, 0, 60, 60, 3) + r(6, 5, 48, 9, 2, "none") + c(30, 36, 17) + c(30, 36, 11, "none"), keywords: "laundry" },
  { id: "storage-cabinet", name: "Storage cabinet", category: "Other Objects", w: 80, h: 40, markup: r(0, 0, 80, 40) + l(40, 0, 40, 40) + c(34, 20, 2) + c(46, 20, 2) + r(5, 5, 30, 30, 0, "none") + r(45, 5, 30, 30, 0, "none"), keywords: "cupboard locker" },

  // ===== Doors & windows =====
  { id: "door-single", name: "Door — single", category: "Doors & Windows", w: 90, h: 90, wallAxis: "bottom", markup: cut(0, 90 - DOOR_CUT_H / 2, 90, DOOR_CUT_H) + r(0, 0, 4, 90, 0) + `<path d="M4 0 A86 86 0 0 1 90 86" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>` + l(0, 90, 90, 90), keywords: "swing" },
  { id: "door-double", name: "Door — double", category: "Doors & Windows", w: 180, h: 90, wallAxis: "bottom", markup: cut(0, 90 - DOOR_CUT_H / 2, 180, DOOR_CUT_H) + r(0, 0, 4, 90) + r(176, 0, 4, 90) + `<path d="M4 0 A86 86 0 0 1 90 86 M176 0 A86 86 0 0 0 90 86" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>` + l(0, 90, 180, 90) },
  { id: "door-sliding", name: "Door — sliding", category: "Doors & Windows", w: 150, h: 16, wallAxis: "middle", markup: cut(0, 0, 150, 16) + r(0, 2, 78, 5) + r(72, 9, 78, 5) + l(0, 8, 150, 8).replace(S, `stroke="${INK}" stroke-width="0.6"`) },
  { id: "window", name: "Window", category: "Doors & Windows", w: 100, h: 16, wallAxis: "middle", markup: cut(0, 0, 100, 16) + r(0, 0, 100, 16) + l(0, 5.5, 100, 5.5) + l(0, 10.5, 100, 10.5), keywords: "glass" },
  { id: "window-wide", name: "Window — wide", category: "Doors & Windows", w: 200, h: 16, wallAxis: "middle", markup: cut(0, 0, 200, 16) + r(0, 0, 200, 16) + l(0, 5.5, 200, 5.5) + l(0, 10.5, 200, 10.5) + l(66, 0, 66, 16) + l(133, 0, 133, 16), keywords: "glass" },
  { id: "opening", name: "Open archway", category: "Doors & Windows", w: 100, h: 16, wallAxis: "middle", markup: cut(0, 0, 100, 16) + l(0, 0, 0, 16) + l(100, 0, 100, 16), keywords: "gap passage" },

  // ===== Electrical =====
  { id: "el-socket", name: "Power socket", category: "Electrical", w: 24, h: 24, markup: c(12, 12, 10) + l(8, 8, 8, 16) + l(16, 8, 16, 16), keywords: "outlet plug" },
  { id: "el-switch", name: "Switch", category: "Electrical", w: 24, h: 24, markup: c(8, 18, 3.5, INK) + l(8, 18, 20, 5) + l(16, 4, 21, 8), keywords: "light switch" },
  { id: "el-switch-2", name: "Switch — 2 gang", category: "Electrical", w: 30, h: 24, markup: c(7, 18, 3.5, INK) + l(7, 18, 15, 5) + l(12, 4, 16, 8) + c(20, 18, 3.5, INK) + l(20, 18, 28, 5) + l(25, 4, 29, 8) },
  { id: "el-db", name: "Distribution board", category: "Electrical", w: 44, h: 30, markup: r(0, 0, 44, 30) + p("M0 0 L44 30 L0 30 Z", INK), keywords: "db panel fuse" },
  { id: "el-tv", name: "TV point", category: "Electrical", w: 26, h: 26, markup: r(2, 7, 22, 15, 2) + p("M8 7 L13 1 L18 7"), keywords: "antenna cable" },
  { id: "el-phone", name: "Telephone point", category: "Electrical", w: 26, h: 26, markup: c(13, 13, 11) + p("M7 9 q6 -5 12 0 l-3 3 q-3 -2 -6 0 Z", INK), keywords: "data internet" },
  { id: "el-ac", name: "AC unit", category: "Electrical", w: 90, h: 26, markup: r(0, 0, 90, 26, 5) + l(8, 18, 82, 18) + l(8, 13, 82, 13) + c(80, 6, 1.5, INK), keywords: "air conditioner split" },

  // ===== Lights & fans =====
  { id: "light-ceiling", name: "Ceiling light", category: "Lights & Fans", w: 32, h: 32, markup: c(16, 16, 13) + l(7, 7, 25, 25) + l(25, 7, 7, 25), keywords: "lamp" },
  { id: "light-wall", name: "Wall light", category: "Lights & Fans", w: 32, h: 16, markup: l(0, 0, 32, 0) + p("M5 0 A11 11 0 0 0 27 0 Z"), keywords: "lamp sconce" },
  { id: "light-spot", name: "Spot light", category: "Lights & Fans", w: 22, h: 22, markup: c(11, 11, 8) + c(11, 11, 3, INK) + l(11, 0, 11, 3) + l(11, 19, 11, 22) + l(0, 11, 3, 11) + l(19, 11, 22, 11), keywords: "downlight" },
  { id: "light-tube", name: "Tube light", category: "Lights & Fans", w: 120, h: 12, markup: r(0, 0, 120, 12, 2) + l(6, 6, 114, 6) },
  {
    id: "fan-ceiling",
    name: "Ceiling fan",
    category: "Lights & Fans",
    w: 90,
    h: 90,
    markup: [0, 90, 180, 270].map((a) => e(45, 21, 9, 19, "#fff", `transform="rotate(${a} 45 45)"`)).join("") + c(45, 45, 7),
    keywords: "blades",
  },
  { id: "fan-exhaust", name: "Exhaust fan", category: "Lights & Fans", w: 32, h: 32, markup: r(0, 0, 32, 32, 2) + c(16, 16, 13, "none") + [0, 90, 180, 270].map((a) => e(16, 9, 3.5, 6.5, "#fff", `transform="rotate(${a} 16 16)"`)).join("") },

  // ===== Plumbing =====
  { id: "pl-tap", name: "Water tap", category: "Plumbing", w: 26, h: 26, markup: c(13, 13, 5, INK) + l(13, 13, 13, 24) + l(6, 4, 20, 4) + l(13, 4, 13, 8), keywords: "faucet" },
  { id: "pl-drain", name: "Floor drain", category: "Plumbing", w: 26, h: 26, markup: r(2, 2, 22, 22, 2) + l(2, 9, 24, 9) + l(2, 17, 24, 17) + l(9, 2, 9, 24) + l(17, 2, 17, 24) },
  { id: "pl-heater", name: "Water heater", category: "Plumbing", w: 44, h: 44, markup: c(22, 22, 20) + p("M10 16 H16 L19 28 L25 16 L28 28 L34 28") , keywords: "geyser boiler" },
  { id: "pl-tank", name: "Water tank", category: "Plumbing", w: 80, h: 80, markup: c(40, 40, 38) + c(40, 40, 30, "none") + p("M16 40 q12 -10 24 0 t24 0"), keywords: "storage" },
  { id: "pl-gas", name: "Gas point", category: "Plumbing", w: 26, h: 26, markup: c(13, 13, 11) + p("M13 5 L21 19 L5 19 Z", INK) },
  { id: "pl-riser", name: "Pipe riser", category: "Plumbing", w: 22, h: 22, markup: c(11, 11, 10) + c(11, 11, 4, INK), keywords: "shaft duct" },

  // ===== Staircases =====
  { id: "stairs-straight", name: "Stairs — straight", category: "Staircases", w: 100, h: 300, markup: stairsStraight(100, 300, 16), keywords: "steps" },
  {
    id: "stairs-l",
    name: "Stairs — L shape",
    category: "Staircases",
    w: 200,
    h: 200,
    markup:
      r(0, 0, 90, 90) +
      r(0, 90, 90, 110) +
      [1, 2, 3, 4, 5].map((i) => l(0, 90 + i * 18.3, 90, 90 + i * 18.3)).join("") +
      r(90, 0, 110, 90) +
      [1, 2, 3, 4, 5].map((i) => l(90 + i * 18.3, 0, 90 + i * 18.3, 90)).join("") +
      l(45, 190, 45, 120) + p("M37 132 L45 118 L53 132") + l(45, 45, 45, 45) + p("M100 45 H190") + p("M182 37 L196 45 L182 53"),
    keywords: "steps corner",
  },
  {
    id: "stairs-u",
    name: "Stairs — U shape",
    category: "Staircases",
    w: 180,
    h: 300,
    markup:
      r(0, 0, 180, 60) +
      r(0, 60, 80, 240) +
      r(100, 60, 80, 240) +
      Array.from({ length: 11 }, (_, i) => l(0, 60 + (i + 1) * 20, 80, 60 + (i + 1) * 20) + l(100, 60 + (i + 1) * 20, 180, 60 + (i + 1) * 20)).join("") +
      l(40, 285, 40, 80) + p("M32 94 L40 80 L48 94") + l(140, 80, 140, 285) + p("M132 271 L140 285 L148 271"),
    keywords: "steps half turn",
  },
  {
    id: "stairs-spiral",
    name: "Stairs — spiral",
    category: "Staircases",
    w: 150,
    h: 150,
    markup: c(75, 75, 73) + c(75, 75, 10) + Array.from({ length: 12 }, (_, i) => `<line x1="${75 + Math.cos((i * Math.PI) / 6) * 10}" y1="${75 + Math.sin((i * Math.PI) / 6) * 10}" x2="${75 + Math.cos((i * Math.PI) / 6) * 73}" y2="${75 + Math.sin((i * Math.PI) / 6) * 73}" ${S}/>`).join(""),
    keywords: "steps round",
  },

  // ===== Elevators =====
  { id: "lift-car", name: "Elevator", category: "Elevators", w: 180, h: 180, markup: r(0, 0, 180, 180) + r(14, 14, 152, 152, 0, "none") + l(14, 14, 166, 166) + l(166, 14, 14, 166) + cut(52, 170, 76, 20) + l(52, 180, 52, 168) + l(128, 180, 128, 168), keywords: "lift" },
  { id: "lift-shaft", name: "Elevator shaft", category: "Elevators", w: 200, h: 220, markup: r(0, 0, 200, 220) + r(12, 12, 176, 196, 0, "none") + r(30, 30, 140, 150, 0, "none") + l(30, 30, 170, 180) + l(170, 30, 30, 180) + l(70, 208, 70, 190) + l(130, 208, 130, 190), keywords: "lift core" },

  // ===== Annotations =====
  {
    id: "north-arrow",
    name: "North arrow",
    category: "Annotations",
    w: 60,
    h: 90,
    markup: c(30, 58, 28) + p("M30 34 L40 70 L30 62 L20 70 Z", INK) + p("M22 24 V8 L38 24 V8"),
    keywords: "compass orientation",
  },
  { id: "dim-line", name: "Dimension line", category: "Annotations", w: 200, h: 30, markup: l(0, 15, 200, 15) + l(0, 4, 0, 26) + l(200, 4, 200, 26) + l(-5, 20, 5, 10) + l(195, 20, 205, 10), keywords: "measure length" },
  { id: "level-mark", name: "Level marker", category: "Annotations", w: 44, h: 30, markup: p("M0 20 H44") + p("M22 20 L12 6 H32 Z", INK) + l(22, 20, 22, 30), keywords: "elevation height" },
  { id: "section-mark", name: "Section marker", category: "Annotations", w: 50, h: 50, markup: c(25, 25, 20) + l(5, 25, 45, 25) + p("M25 25 L25 5", "none") + p("M18 12 L25 4 L32 12", INK), keywords: "cut" },
  { id: "scale-bar", name: "Scale bar", category: "Annotations", w: 200, h: 16, markup: r(0, 0, 50, 8, 0, INK) + r(50, 0, 50, 8) + r(100, 0, 50, 8, 0, INK) + r(150, 0, 50, 8) + l(0, 8, 0, 16) + l(100, 8, 100, 16) + l(200, 8, 200, 16) },
  { id: "break-line", name: "Break line", category: "Annotations", w: 100, h: 24, markup: p("M0 12 H34 L40 2 L50 22 L60 2 L66 12 H100"), keywords: "zigzag" },
];

// ===== Rugs & Decor (added: prayer mats, carpets, curtains, plants and soft furnishings) =====
const diamond = (cx: number, cy: number, rx: number, ry: number) => p(`M${cx} ${cy - ry} L${cx + rx} ${cy} L${cx} ${cy + ry} L${cx - rx} ${cy} Z`);
const wave = (w: number, amp: number, step: number) => {
  let d = `M0 ${amp}`;
  for (let x = 0; x < w; x += step) d += ` q${step / 4} ${-amp} ${step / 2} 0 t${step / 2} 0`;
  return d;
};

SYMBOLS.push(
  {
    id: "prayer-mat",
    name: "Prayer mat (jaynamaz)",
    category: "Rugs & Decor",
    w: 70,
    h: 110,
    markup: r(0, 0, 70, 110, 3) + r(5, 5, 60, 100, 2, "none") + p("M16 66 V44 Q35 12 54 44 V66 Z") + p("M23 66 V47 Q35 24 47 47 V66 Z") + diamond(35, 84, 8, 11) + l(0, 4, 70, 4) + l(0, 106, 70, 106),
    keywords: "jaynamaz janamaz namaz salah musalla prayer mat",
  },
  {
    id: "rug-rect",
    name: "Carpet — rectangle",
    category: "Rugs & Decor",
    w: 200,
    h: 140,
    markup: r(0, 0, 200, 140, 4) + r(8, 8, 184, 124, 2, "none") + r(18, 18, 164, 104, 2, "none") + diamond(100, 70, 48, 34) + c(100, 70, 9),
    keywords: "rug carpet mat",
  },
  {
    id: "rug-large",
    name: "Carpet — large",
    category: "Rugs & Decor",
    w: 300,
    h: 200,
    markup: r(0, 0, 300, 200, 4) + r(10, 10, 280, 180, 2, "none") + r(24, 24, 252, 152, 2, "none") + diamond(150, 100, 70, 48) + diamond(70, 100, 26, 30) + diamond(230, 100, 26, 30) + c(150, 100, 10),
    keywords: "rug carpet big living room",
  },
  {
    id: "rug-round",
    name: "Carpet — round",
    category: "Rugs & Decor",
    w: 150,
    h: 150,
    markup: c(75, 75, 74) + c(75, 75, 64, "none") + c(75, 75, 46, "none") + Array.from({ length: 8 }, (_, i) => `<line x1="${75 + Math.cos((i * Math.PI) / 4) * 14}" y1="${75 + Math.sin((i * Math.PI) / 4) * 14}" x2="${75 + Math.cos((i * Math.PI) / 4) * 44}" y2="${75 + Math.sin((i * Math.PI) / 4) * 44}" ${S}/>`).join("") + c(75, 75, 12),
    keywords: "rug carpet circle",
  },
  {
    id: "rug-runner",
    name: "Carpet runner",
    category: "Rugs & Decor",
    w: 80,
    h: 240,
    markup: r(0, 0, 80, 240, 3) + r(6, 6, 68, 228, 2, "none") + diamond(40, 50, 22, 30) + diamond(40, 120, 22, 30) + diamond(40, 190, 22, 30),
    keywords: "rug hallway corridor",
  },
  {
    id: "door-mat",
    name: "Door mat",
    category: "Rugs & Decor",
    w: 70,
    h: 45,
    markup: r(0, 0, 70, 45, 5) + [10, 20, 30, 40, 50, 60].map((x) => l(x, 6, x, 39)).join(""),
    keywords: "welcome entrance",
  },
  { id: "curtain", name: "Curtain", category: "Rugs & Decor", w: 150, h: 18, markup: l(0, 2, 150, 2) + p(wave(150, 7, 15)).replace('d="', 'transform="translate(0 6)" d="'), keywords: "drapes blind" },
  { id: "plant-small", name: "Plant — small", category: "Rugs & Decor", w: 40, h: 40, markup: c(20, 20, 18) + [0, 60, 120, 180, 240, 300].map((a) => e(20, 10, 4.5, 9, "#fff", `transform="rotate(${a} 20 20)"`)).join("") + c(20, 20, 3, INK), keywords: "flower pot tub green" },
  { id: "plant-large", name: "Plant — large", category: "Rugs & Decor", w: 70, h: 70, markup: c(35, 35, 33) + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => e(35, 15, 6, 16, "#fff", `transform="rotate(${a} 35 35)"`)).join("") + c(35, 35, 5, INK), keywords: "tree palm indoor green" },
  { id: "bean-bag", name: "Bean bag", category: "Rugs & Decor", w: 80, h: 80, markup: p("M12 22 Q40 -4 68 22 Q84 42 68 64 Q40 86 12 64 Q-4 42 12 22 Z", "#fff") + p("M26 42 Q40 28 54 42"), keywords: "puff seat" },
  { id: "armchair", name: "Armchair", category: "Rugs & Decor", w: 85, h: 85, markup: r(0, 0, 85, 85, 10) + r(14, 0, 57, 22, 8) + r(0, 10, 15, 75, 6) + r(70, 10, 15, 75, 6) + r(15, 24, 55, 56, 6), keywords: "chair single sofa recliner" },
  { id: "ottoman", name: "Ottoman / pouf", category: "Rugs & Decor", w: 45, h: 45, markup: r(0, 0, 45, 45, 10) + c(22.5, 22.5, 12, "none"), keywords: "stool footrest" },
  { id: "floor-lamp", name: "Floor lamp", category: "Rugs & Decor", w: 32, h: 32, markup: c(16, 16, 14) + c(16, 16, 6, "none") + c(16, 16, 2, INK), keywords: "light stand" },
  { id: "mirror", name: "Wall mirror", category: "Rugs & Decor", w: 70, h: 8, markup: r(0, 0, 70, 8, 1) + l(10, 8, 18, 0) + l(26, 8, 34, 0), keywords: "glass" },
  { id: "tv-wall", name: "TV (wall mounted)", category: "Rugs & Decor", w: 120, h: 10, markup: r(0, 0, 120, 10, 1) + l(8, 5, 112, 5), keywords: "television screen" },
  { id: "round-table", name: "Round table", category: "Rugs & Decor", w: 120, h: 120, markup: c(60, 60, 58) + c(60, 60, 46, "none"), keywords: "dining coffee circle" },
  {
    id: "bunk-bed",
    name: "Bunk bed",
    category: "Rugs & Decor",
    w: 110,
    h: 200,
    markup: r(0, 0, 100, 200, 5) + r(4, 12, 92, 184, 4) + r(8, 17, 84, 30, 8) + l(4, 100, 96, 100) + r(100, 40, 10, 100, 2) + [52, 66, 80, 94, 108, 122].map((y) => l(100, y, 110, y)).join(""),
    keywords: "children kids two beds ladder",
  },
  { id: "cot", name: "Baby cot", category: "Rugs & Decor", w: 70, h: 130, markup: r(0, 0, 70, 130, 4) + r(5, 5, 60, 120, 3) + [14, 24, 34, 44, 56, 66, 76].map((x) => l(x, 5, x, 14)).join("") + r(12, 14, 46, 24, 8), keywords: "crib baby child" },
  { id: "fish-tank", name: "Aquarium", category: "Rugs & Decor", w: 100, h: 40, markup: r(0, 0, 100, 40, 2) + r(5, 5, 90, 30, 1, "none") + p("M20 20 q10 -8 20 0 q-10 8 -20 0 Z M40 20 l8 -5 v10 Z") + p("M62 24 q8 -6 16 0 q-8 6 -16 0 Z"), keywords: "fish" },
  { id: "piano", name: "Piano", category: "Rugs & Decor", w: 150, h: 60, markup: r(0, 0, 150, 60, 3) + r(6, 28, 138, 26, 0, "none") + Array.from({ length: 22 }, (_, i) => l(6 + (i + 1) * 6.3, 28, 6 + (i + 1) * 6.3, 54)).join(""), keywords: "keyboard music" },
  { id: "shelf-wall", name: "Wall shelf", category: "Rugs & Decor", w: 100, h: 22, markup: r(0, 0, 100, 22, 1) + l(0, 11, 100, 11), keywords: "rack display" },
);

// ===== More furniture for every room (bedroom, living, dining, kitchen, bathroom, office, balcony, parking) =====
/** A chair seen from above, centred at (cx,cy), its back turned `deg`° clockwise from "up" (so it faces the table when put round one). */
const chairAt = (cx: number, cy: number, deg = 0) => `<g transform="rotate(${deg} ${cx} ${cy})">${r(cx - 19, cy - 16, 38, 32, 6)}${r(cx - 19, cy - 22, 38, 7, 3)}</g>`;
const lines = (xs: number[], y1: number, y2: number) => xs.map((x) => l(x, y1, x, y2)).join("");

SYMBOLS.push(
  // ---- Bedroom ----
  { id: "almirah", name: "Almirah (steel)", category: "Bedroom", w: 90, h: 50, markup: r(0, 0, 90, 50) + l(45, 0, 45, 50) + r(5, 5, 35, 40, 0, "none") + r(50, 5, 35, 40, 0, "none") + c(40, 25, 2.5, INK) + c(50, 25, 2.5, INK), keywords: "cupboard wardrobe locker" },
  { id: "wardrobe-sliding", name: "Wardrobe — sliding", category: "Bedroom", w: 180, h: 65, markup: r(0, 0, 180, 65) + r(4, 4, 60, 57, 0, "none") + r(60, 8, 60, 53, 0, "none") + r(116, 4, 60, 57, 0, "none"), keywords: "closet" },
  { id: "wardrobe-corner", name: "Wardrobe — corner", category: "Bedroom", w: 120, h: 120, markup: p("M0 0 H120 V55 H55 V120 H0 Z", "#fff") + p("M7 7 H113 V48 H48 V113 H7 Z") + l(60, 7, 60, 48) + l(7, 60, 48, 60), keywords: "closet L shape" },
  { id: "chest-drawers", name: "Chest of drawers", category: "Bedroom", w: 90, h: 45, markup: r(0, 0, 90, 45) + l(0, 15, 90, 15) + l(0, 30, 90, 30) + c(45, 7.5, 2, INK) + c(45, 22.5, 2, INK) + c(45, 37.5, 2, INK), keywords: "dresser" },
  { id: "bed-bench", name: "Bed-end bench", category: "Bedroom", w: 120, h: 40, markup: r(0, 0, 120, 40, 8) + r(6, 6, 108, 28, 5, "none") + l(40, 6, 40, 34) + l(80, 6, 80, 34) },
  { id: "bed-khat", name: "Wooden bed (khat)", category: "Bedroom", w: 150, h: 200, markup: bed(150, 200, 2) + r(0, 0, 150, 14, 3) + l(10, 7, 140, 7), keywords: "palong palanka" },
  { id: "chowki", name: "Chowki / folding bed", category: "Bedroom", w: 90, h: 190, markup: r(0, 0, 90, 190, 3) + r(5, 5, 80, 180, 2, "none") + [20, 35, 50, 65, 80, 95, 110, 125, 140, 155, 170].map((y) => l(5, y, 85, y)).join("") },
  { id: "study-table", name: "Study table", category: "Bedroom", w: 120, h: 55, markup: r(0, 0, 120, 55) + r(78, 0, 42, 55, 0, "none") + l(78, 18, 120, 18) + l(78, 36, 120, 36) + r(8, 8, 56, 6, 1, "none"), keywords: "desk student kids" },

  // ---- Living & Dining ----
  { id: "recliner", name: "Recliner", category: "Living & Dining", w: 90, h: 100, markup: r(0, 0, 90, 70, 12) + r(14, 0, 62, 20, 8) + r(0, 12, 14, 58, 6) + r(76, 12, 14, 58, 6) + r(10, 74, 70, 24, 8), keywords: "lounge chair sofa single" },
  {
    id: "sofa-u",
    name: "Sofa — U shaped",
    category: "Living & Dining",
    w: 300,
    h: 250,
    markup: p("M0 0 H300 V250 H215 V95 H85 V250 H0 Z", "#fff") + p("M14 14 H286 V236 H229 V81 H71 V236 H14 Z") + l(150, 14, 150, 81) + l(14, 100, 71, 100) + l(14, 170, 71, 170) + l(229, 100, 286, 100) + l(229, 170, 286, 170),
    keywords: "couch sectional large",
  },
  { id: "daybed", name: "Day bed / diwan", category: "Living & Dining", w: 190, h: 90, markup: r(0, 0, 190, 90, 6) + r(6, 6, 178, 78, 4, "none") + r(10, 12, 28, 66, 8) + l(50, 6, 50, 84), keywords: "diwan couch seat" },
  { id: "console", name: "Console table", category: "Living & Dining", w: 120, h: 35, markup: r(0, 0, 120, 35, 2) + r(5, 5, 110, 25, 1, "none"), keywords: "hall entrance" },
  { id: "display-cabinet", name: "Display cabinet", category: "Living & Dining", w: 120, h: 40, markup: r(0, 0, 120, 40) + r(5, 5, 110, 30, 0, "none") + lines([40, 80], 5, 35) + l(8, 32, 36, 8), keywords: "showcase crockery" },
  { id: "tv-stand-low", name: "TV stand — low", category: "Living & Dining", w: 180, h: 45, markup: r(0, 0, 180, 45) + lines([60, 120], 0, 45) + r(40, 6, 100, 6, 1, "none"), keywords: "television unit" },
  { id: "table-square", name: "Coffee table — square", category: "Living & Dining", w: 70, h: 70, markup: r(0, 0, 70, 70, 6) + r(8, 8, 54, 54, 3, "none") },
  { id: "table-side-round", name: "Side table — round", category: "Living & Dining", w: 50, h: 50, markup: c(25, 25, 24) + c(25, 25, 16, "none") },
  { id: "dining-4", name: "Dining set — 4 chairs", category: "Living & Dining", w: 200, h: 200, markup: r(50, 50, 100, 100, 6) + r(58, 58, 84, 84, 3, "none") + chairAt(100, 28, 0) + chairAt(100, 172, 180) + chairAt(28, 100, -90) + chairAt(172, 100, 90), keywords: "table chairs" },
  { id: "dining-6", name: "Dining set — 6 chairs", category: "Living & Dining", w: 290, h: 210, markup: r(50, 50, 190, 110, 6) + r(58, 58, 174, 94, 3, "none") + chairAt(105, 28, 0) + chairAt(185, 28, 0) + chairAt(105, 182, 180) + chairAt(185, 182, 180) + chairAt(28, 105, -90) + chairAt(262, 105, 90), keywords: "table chairs family" },
  { id: "dining-round", name: "Dining set — round", category: "Living & Dining", w: 220, h: 220, markup: c(110, 110, 52) + c(110, 110, 42, "none") + chairAt(110, 36, 0) + chairAt(110, 184, 180) + chairAt(36, 110, -90) + chairAt(184, 110, 90), keywords: "table chairs circle" },
  { id: "crockery", name: "Crockery cabinet", category: "Living & Dining", w: 120, h: 45, markup: r(0, 0, 120, 45) + r(5, 5, 50, 35, 0, "none") + r(65, 5, 50, 35, 0, "none") + c(58, 22.5, 2, INK) + c(62, 22.5, 2, INK), keywords: "buffet sideboard" },
  { id: "dining-bench", name: "Dining bench", category: "Living & Dining", w: 140, h: 40, markup: r(0, 0, 140, 40, 4) + r(5, 5, 130, 30, 2, "none") },

  // ---- Kitchen ----
  { id: "microwave", name: "Microwave", category: "Kitchen", w: 50, h: 40, markup: r(0, 0, 50, 40, 2) + r(5, 6, 30, 28, 1, "none") + l(40, 8, 46, 8) + c(43, 20, 3) + l(40, 30, 46, 30) },
  { id: "kitchen-island", name: "Kitchen island", category: "Kitchen", w: 180, h: 90, markup: r(0, 0, 180, 90, 3) + r(6, 6, 168, 78, 2, "none") + l(6, 70, 174, 70), keywords: "counter breakfast bar" },
  { id: "kitchen-corner", name: "Kitchen counter — L shape", category: "Kitchen", w: 200, h: 200, markup: p("M0 0 H200 V60 H60 V200 H0 Z", "#fff") + p("M6 6 H194 V54 H54 V194 H6 Z") + l(60, 6, 60, 54) + l(6, 60, 54, 60), keywords: "cabinet corner" },
  { id: "kitchen-u", name: "Kitchen counter — U shape", category: "Kitchen", w: 300, h: 240, markup: p("M0 0 H300 V240 H240 V60 H60 V240 H0 Z", "#fff") + p("M6 6 H294 V234 H246 V54 H54 V234 H6 Z") + l(60, 6, 60, 54) + l(240, 6, 240, 54), keywords: "cabinet" },
  { id: "wall-cabinet", name: "Wall cabinet (above)", category: "Kitchen", w: 120, h: 35, markup: `<rect x="0" y="0" width="120" height="35" fill="none" stroke="${INK}" stroke-width="1.4" stroke-dasharray="6 4"/>` + `<line x1="0" y1="0" x2="120" y2="35" stroke="${INK}" stroke-width="1" stroke-dasharray="6 4"/>` + `<line x1="120" y1="0" x2="0" y2="35" stroke="${INK}" stroke-width="1" stroke-dasharray="6 4"/>`, keywords: "overhead shelf cupboard" },
  { id: "chimney", name: "Chimney / hood", category: "Kitchen", w: 90, h: 50, markup: p("M10 0 H80 L90 50 H0 Z", "#fff") + c(45, 25, 14, "none") + c(45, 25, 4, INK), keywords: "exhaust hood" },
  { id: "sink-double", name: "Sink — double with drainer", category: "Kitchen", w: 140, h: 55, markup: r(0, 0, 140, 55) + r(6, 8, 36, 39, 6) + r(48, 8, 36, 39, 6) + lines([94, 100, 106, 112, 118, 124, 130], 10, 45) + c(45, 4, 2.5, INK) },
  { id: "kitchen-table", name: "Kitchen table (small)", category: "Kitchen", w: 100, h: 70, markup: r(0, 0, 100, 70, 4) + r(6, 6, 88, 58, 2, "none") },
  { id: "water-filter", name: "Water filter", category: "Kitchen", w: 36, h: 36, markup: c(18, 18, 16) + c(18, 18, 7, "none") + c(18, 18, 2, INK) },
  { id: "gas-cylinder", name: "Gas cylinder", category: "Kitchen", w: 36, h: 36, markup: c(18, 18, 16) + c(18, 18, 9, "none") + c(18, 18, 3, INK), keywords: "lpg" },
  { id: "pantry-shelf", name: "Pantry shelves", category: "Kitchen", w: 120, h: 40, markup: r(0, 0, 120, 40) + lines([30, 60, 90], 0, 40) + r(4, 4, 112, 32, 0, "none") },

  // ---- Bathroom ----
  { id: "toilet-squat", name: "Toilet — squat pan", category: "Bathroom", w: 50, h: 70, markup: r(0, 0, 50, 70, 6) + r(8, 8, 14, 24, 5, "none") + r(28, 8, 14, 24, 5, "none") + e(25, 50, 10, 16, "none") + c(25, 50, 3, INK), keywords: "indian asian commode" },
  { id: "health-faucet", name: "Health faucet / bidet", category: "Bathroom", w: 18, h: 18, markup: c(9, 9, 8) + l(9, 9, 9, 17) + c(9, 9, 2, INK) },
  { id: "towel-rack", name: "Towel rack", category: "Bathroom", w: 60, h: 14, markup: r(0, 0, 60, 14, 2) + lines([10, 22, 34, 46], 2, 12) },
  { id: "vanity-double", name: "Vanity — double basin", category: "Bathroom", w: 150, h: 55, markup: r(0, 0, 150, 55, 4) + e(38, 30, 22, 15, "none") + e(112, 30, 22, 15, "none") + c(38, 8, 3, INK) + c(112, 8, 3, INK) },
  { id: "shower-corner", name: "Shower — corner", category: "Bathroom", w: 100, h: 100, markup: p("M0 0 H100 A100 100 0 0 1 0 100 Z", "#fff") + c(30, 30, 4) + c(10, 10, 7, "none") },
  { id: "mirror-cabinet", name: "Mirror cabinet", category: "Bathroom", w: 60, h: 15, markup: r(0, 0, 60, 15, 1) + l(8, 15, 20, 0) + l(24, 15, 36, 0) },

  // ---- Office & Study ----
  { id: "desk-l", name: "Desk — L shape", category: "Office & Study", w: 180, h: 150, markup: p("M0 0 H180 V60 H70 V150 H0 Z", "#fff") + p("M6 6 H174 V54 H64 V144 H6 Z"), keywords: "corner table" },
  { id: "workstation", name: "Workstation (desk + chair)", category: "Office & Study", w: 140, h: 130, markup: r(0, 0, 140, 65) + r(48, 8, 44, 5, 1) + r(52, 26, 36, 12, 2, "none") + c(70, 100, 20) + r(50, 76, 40, 8, 4), keywords: "computer pc office" },
  { id: "reception", name: "Reception desk", category: "Office & Study", w: 200, h: 80, markup: p("M0 0 H200 V80 H60 V45 H0 Z", "#fff") + p("M6 6 H194 V74 H66 V39 H6 Z") },
  { id: "conference", name: "Conference table (8)", category: "Office & Study", w: 340, h: 190, markup: r(50, 45, 240, 100, 12) + r(58, 53, 224, 84, 8, "none") + chairAt(105, 26, 0) + chairAt(170, 26, 0) + chairAt(235, 26, 0) + chairAt(105, 164, 180) + chairAt(170, 164, 180) + chairAt(235, 164, 180) + chairAt(26, 95, -90) + chairAt(314, 95, 90), keywords: "meeting boardroom" },
  {
    id: "meeting-round",
    name: "Meeting table — round (6)",
    category: "Office & Study",
    w: 230,
    h: 230,
    markup: c(115, 115, 58) + c(115, 115, 48, "none") + [0, 60, 120, 180, 240, 300].map((a) => chairAt(115 + 88 * Math.sin((a * Math.PI) / 180), 115 - 88 * Math.cos((a * Math.PI) / 180), a)).join(""),
  },
  { id: "filing-cabinet", name: "Filing cabinet", category: "Office & Study", w: 45, h: 60, markup: r(0, 0, 45, 60, 2) + l(0, 20, 45, 20) + l(0, 40, 45, 40) + l(15, 10, 30, 10) + l(15, 30, 30, 30) + l(15, 50, 30, 50) },
  { id: "printer", name: "Printer / copier", category: "Office & Study", w: 55, h: 45, markup: r(0, 0, 55, 45, 3) + r(8, 6, 39, 10, 1, "none") + r(10, 24, 35, 16, 1, "none") },
  { id: "whiteboard", name: "Whiteboard", category: "Office & Study", w: 150, h: 8, markup: r(0, 0, 150, 8, 1) + l(6, 4, 144, 4) },
  { id: "lockers", name: "Lockers", category: "Office & Study", w: 100, h: 45, markup: r(0, 0, 100, 45) + lines([25, 50, 75], 0, 45) + [12, 37, 62, 87].map((x) => c(x, 22, 2, INK)).join("") },

  // ---- Balcony & Parking ----
  { id: "balcony-set", name: "Balcony set (2 chairs + table)", category: "Balcony & Parking", w: 130, h: 130, markup: c(65, 65, 24) + c(65, 65, 16, "none") + chairAt(65, 20, 0) + chairAt(65, 110, 180) },
  { id: "outdoor-bench", name: "Bench", category: "Balcony & Parking", w: 150, h: 45, markup: r(0, 0, 150, 45, 4) + r(5, 5, 140, 35, 2, "none") + lines([30, 60, 90, 120], 5, 40) },
  { id: "swing-chair", name: "Swing / hanging chair", category: "Balcony & Parking", w: 85, h: 85, markup: c(42, 42, 40) + c(42, 42, 28, "none") + c(42, 8, 3, INK) },
  { id: "planter-box", name: "Planter box", category: "Balcony & Parking", w: 120, h: 32, markup: r(0, 0, 120, 32, 3) + [18, 46, 74, 102].map((x) => c(x, 16, 9)).join(""), keywords: "garden plants flower" },
  { id: "drying-rack", name: "Clothes drying rack", category: "Balcony & Parking", w: 130, h: 45, markup: r(0, 0, 130, 45, 2, "none") + [9, 18, 27, 36].map((y) => l(0, y, 130, y)).join(""), keywords: "laundry" },
  { id: "grill", name: "BBQ grill", category: "Balcony & Parking", w: 70, h: 45, markup: r(0, 0, 70, 45, 4) + lines([14, 24, 34, 44, 54], 6, 39) + c(62, 6, 2.5, INK) },
  {
    id: "car",
    name: "Car",
    category: "Balcony & Parking",
    w: 180,
    h: 450,
    markup:
      p("M34 10 Q90 -6 146 10 Q176 40 176 100 V355 Q176 415 148 440 Q90 456 32 440 Q4 415 4 355 V100 Q4 40 34 10 Z", "#fff") +
      p("M38 110 Q90 92 142 110 L136 150 Q90 140 44 150 Z") +
      p("M44 300 Q90 312 136 300 L142 342 Q90 358 38 342 Z") +
      r(30, 150, 120, 150, 22, "none") +
      r(-2, 60, 8, 60, 3, INK) + r(174, 60, 8, 60, 3, INK) + r(-2, 330, 8, 60, 3, INK) + r(174, 330, 8, 60, 3, INK),
    keywords: "parking vehicle garage",
  },
  { id: "motorbike", name: "Motorbike", category: "Balcony & Parking", w: 70, h: 190, markup: r(30, 4, 10, 44, 5) + r(30, 142, 10, 44, 5) + l(6, 52, 64, 52) + e(35, 92, 12, 44) + e(35, 120, 11, 24) + c(35, 52, 5, INK), keywords: "bike scooter parking" },
  { id: "bicycle", name: "Bicycle", category: "Balcony & Parking", w: 55, h: 180, markup: r(24, 4, 7, 50, 3) + r(24, 126, 7, 50, 3) + l(27, 40, 27, 150) + l(8, 50, 47, 50) + e(27, 112, 7, 10, "#fff"), keywords: "cycle parking" },
  { id: "generator", name: "Generator", category: "Balcony & Parking", w: 110, h: 65, markup: r(0, 0, 110, 65, 3) + r(8, 8, 66, 49, 2, "none") + c(92, 20, 7) + lines([86, 92, 98], 36, 56), keywords: "ips power backup" },
);

// ===== Roof & Recreation, and Basement & Utilities (top-floor pools and courts; underground parking, plant and floor finishes) =====
const carMarkup = SYMBOLS.find((s) => s.id === "car")!.markup;
const waves = (x: number, y: number, w: number, n: number) => Array.from({ length: n }, (_, i) => p(`M${x} ${y + i * 26} q${w / 16} -9 ${w / 8} 0 t${w / 8} 0 t${w / 8} 0 t${w / 8} 0 t${w / 8} 0 t${w / 8} 0 t${w / 8} 0 t${w / 8} 0`)).join("");
const hatch = (x: number, y: number, w: number, h: number, gap: number) => {
  let s = "";
  for (let d = gap; d < w + h; d += gap) {
    const x1 = Math.min(d, w);
    const y1 = d > w ? d - w : 0;
    const x2 = d > h ? d - h : 0;
    const y2 = Math.min(d, h);
    s += l(x + x1, y + y1, x + x2, y + y2);
  }
  return s;
};

SYMBOLS.push(
  // ---------- Roof & Recreation ----------
  { id: "pool", name: "Swimming pool", category: "Roof & Recreation", w: 800, h: 400, markup: r(0, 0, 800, 400, 18) + r(16, 16, 768, 368, 10, "none") + waves(60, 120, 320, 3) + waves(420, 150, 320, 3) + r(0, 120, 16, 8, 2) + r(0, 270, 16, 8, 2), keywords: "swimming water rooftop" },
  { id: "pool-kids", name: "Kids pool", category: "Roof & Recreation", w: 300, h: 220, markup: r(0, 0, 300, 220, 60) + r(14, 14, 272, 192, 48, "none") + waves(50, 90, 200, 2), keywords: "children shallow splash" },
  { id: "jacuzzi", name: "Jacuzzi / hot tub", category: "Roof & Recreation", w: 200, h: 200, markup: c(100, 100, 98) + c(100, 100, 84, "none") + [0, 60, 120, 180, 240, 300].map((a) => c(100 + 56 * Math.sin((a * Math.PI) / 180), 100 - 56 * Math.cos((a * Math.PI) / 180), 8)).join("") + c(100, 100, 14), keywords: "spa bath" },
  {
    id: "court-badminton",
    name: "Badminton court",
    category: "Roof & Recreation",
    w: 1340,
    h: 610,
    markup: r(0, 0, 1340, 610, 0) + l(0, 46, 1340, 46) + l(0, 564, 1340, 564) + l(76, 0, 76, 610) + l(1264, 0, 1264, 610) + l(472, 0, 472, 610) + l(868, 0, 868, 610) + l(472, 305, 76, 305) + l(868, 305, 1264, 305) + `<line x1="670" y1="-20" x2="670" y2="630" stroke="${INK}" stroke-width="4" stroke-dasharray="14 8"/>`,
    keywords: "sports game shuttle roof",
  },
  {
    id: "court-tennis",
    name: "Tennis court",
    category: "Roof & Recreation",
    w: 2377,
    h: 1097,
    markup: r(0, 0, 2377, 1097, 0) + l(0, 137, 2377, 137) + l(0, 960, 2377, 960) + l(548, 137, 548, 960) + l(1829, 137, 1829, 960) + l(548, 548, 1829, 548) + `<line x1="1188" y1="-90" x2="1188" y2="1187" stroke="${INK}" stroke-width="5" stroke-dasharray="16 9"/>`,
    keywords: "sports game ball",
  },
  {
    id: "court-basketball",
    name: "Basketball half court",
    category: "Roof & Recreation",
    w: 1400,
    h: 1500,
    markup: r(0, 0, 1400, 1500, 0) + r(455, 0, 490, 580, 0, "none") + c(700, 580, 180, "none") + c(700, 160, 22, "none") + l(600, 120, 800, 120) + p("M90 0 V300 A675 675 0 0 0 1310 300 V0"),
    keywords: "sports game hoop",
  },
  { id: "court-futsal", name: "Mini football / futsal court", category: "Roof & Recreation", w: 2500, h: 1400, markup: r(0, 0, 2500, 1400, 0) + l(1250, 0, 1250, 1400) + c(1250, 700, 180, "none") + r(0, 400, 300, 600, 0, "none") + r(2200, 400, 300, 600, 0, "none") + r(0, 540, 90, 320, 0, "none") + r(2410, 540, 90, 320, 0, "none"), keywords: "soccer sports game" },
  { id: "track-jog", name: "Jogging track", category: "Roof & Recreation", w: 1400, h: 600, markup: r(0, 0, 1400, 600, 300) + r(110, 110, 1180, 380, 190, "none") + l(700, 0, 700, 110) + l(700, 490, 700, 600), keywords: "running walking oval" },
  { id: "treadmill", name: "Treadmill", category: "Roof & Recreation", w: 80, h: 190, markup: r(0, 0, 80, 190, 6) + r(10, 50, 60, 130, 4, "none") + r(8, 6, 64, 34, 4, "none") + lines([20, 30, 40, 50, 60], 60, 170) },
  { id: "yoga-mat", name: "Yoga mat", category: "Roof & Recreation", w: 65, h: 185, markup: r(0, 0, 65, 185, 8) + r(6, 6, 53, 173, 5, "none"), keywords: "exercise gym" },
  { id: "gym-bench", name: "Gym bench / weights", category: "Roof & Recreation", w: 70, h: 190, markup: r(15, 0, 40, 150, 8) + r(0, 20, 70, 8, 3) + r(0, 120, 70, 8, 3) + r(25, 150, 20, 36, 3), keywords: "exercise fitness" },
  { id: "lawn", name: "Lawn / grass", category: "Roof & Recreation", w: 400, h: 300, markup: r(0, 0, 400, 300, 12) + Array.from({ length: 28 }, (_, i) => p(`M${30 + (i % 7) * 52} ${40 + Math.floor(i / 7) * 70} l5 -14 M${30 + (i % 7) * 52} ${40 + Math.floor(i / 7) * 70} l-5 -14 M${30 + (i % 7) * 52} ${40 + Math.floor(i / 7) * 70} v-18`)).join(""), keywords: "garden grass green" },
  { id: "garden-bed", name: "Garden bed", category: "Roof & Recreation", w: 320, h: 120, markup: p("M10 60 Q10 10 80 14 Q160 4 240 14 Q312 10 310 62 Q312 112 240 106 Q160 116 80 106 Q10 110 10 60 Z", "#fff") + [0, 1, 2, 3, 4].map((i) => c(50 + i * 55, 60 + (i % 2 ? 14 : -14), 14)).join(""), keywords: "plants flowers" },
  { id: "tree-big", name: "Tree (large)", category: "Roof & Recreation", w: 160, h: 160, markup: c(80, 80, 78) + c(80, 80, 56, "none") + c(80, 80, 30, "none") + c(80, 80, 6, INK), keywords: "garden green shade" },
  {
    id: "gazebo",
    name: "Gazebo",
    category: "Roof & Recreation",
    w: 320,
    h: 320,
    markup: p("M96 0 H224 L320 96 V224 L224 320 H96 L0 224 V96 Z", "#fff") + p("M120 40 H200 L280 120 V200 L200 280 H120 L40 200 V120 Z") + c(160, 160, 12, "none") + [[96, 0], [224, 0], [320, 96], [320, 224], [224, 320], [96, 320], [0, 224], [0, 96]].map(([x, y]) => l(160, 160, x, y)).join(""),
    keywords: "pavilion shade seating",
  },
  { id: "pergola", name: "Pergola", category: "Roof & Recreation", w: 420, h: 300, markup: r(0, 0, 420, 300, 0) + lines(Array.from({ length: 13 }, (_, i) => 30 + i * 30), 0, 300) + c(10, 10, 8, INK) + c(410, 10, 8, INK) + c(10, 290, 8, INK) + c(410, 290, 8, INK), keywords: "shade roof garden" },
  { id: "lounger", name: "Sun lounger", category: "Roof & Recreation", w: 70, h: 195, markup: r(0, 0, 70, 195, 10) + r(6, 6, 58, 56, 8, "none") + l(6, 74, 64, 74) + lines([20, 35, 50], 74, 186), keywords: "deck chair pool" },
  { id: "umbrella", name: "Umbrella + table", category: "Roof & Recreation", w: 260, h: 260, markup: c(130, 130, 128) + [0, 45, 90, 135].map((a) => `<line x1="${130 - 128 * Math.cos((a * Math.PI) / 180)}" y1="${130 - 128 * Math.sin((a * Math.PI) / 180)}" x2="${130 + 128 * Math.cos((a * Math.PI) / 180)}" y2="${130 + 128 * Math.sin((a * Math.PI) / 180)}" ${S}/>`).join("") + c(130, 130, 8, INK), keywords: "outdoor shade sun" },
  { id: "swing-set", name: "Swing set / kids play", category: "Roof & Recreation", w: 320, h: 160, markup: r(0, 0, 320, 160, 0, "none") + l(0, 0, 320, 0) + r(70, 40, 40, 60, 6) + r(210, 40, 40, 60, 6) + l(90, 0, 90, 40) + l(230, 0, 230, 40), keywords: "playground children" },
  { id: "sandpit", name: "Sandpit", category: "Roof & Recreation", w: 220, h: 220, markup: c(110, 110, 108) + c(110, 110, 92, "none") + Array.from({ length: 18 }, (_, i) => c(40 + (i % 6) * 28, 50 + Math.floor(i / 6) * 50, 2, INK)).join(""), keywords: "play children" },
  { id: "solar", name: "Solar panels", category: "Roof & Recreation", w: 400, h: 220, markup: r(0, 0, 400, 220, 4) + lines([100, 200, 300], 0, 220) + lines([55, 110, 165], 0, 0).replace(/<line[^>]*\/>/g, "") + l(0, 55, 400, 55) + l(0, 110, 400, 110) + l(0, 165, 400, 165), keywords: "pv energy roof" },
  { id: "roof-tank", name: "Overhead water tank", category: "Roof & Recreation", w: 220, h: 220, markup: r(0, 0, 220, 220, 6) + c(110, 110, 90) + c(110, 110, 70, "none") + c(110, 110, 8, INK), keywords: "rooftop plumbing storage" },
  { id: "lift-room", name: "Lift machine room", category: "Roof & Recreation", w: 300, h: 300, markup: r(0, 0, 300, 300, 0) + r(20, 20, 260, 260, 0, "none") + l(20, 20, 280, 280) + l(280, 20, 20, 280) + r(100, 100, 100, 100, 0), keywords: "elevator top headroom" },
  { id: "stair-head", name: "Roof stair head-room", category: "Roof & Recreation", w: 260, h: 320, markup: r(0, 0, 260, 320, 0) + stairsStraight(100, 240, 12).replace(/^/, `<g transform="translate(20 40)">`) + `</g>` + r(130, 40, 110, 240, 0, "none"), keywords: "staircase access terrace" },
  { id: "dish", name: "Satellite dish", category: "Roof & Recreation", w: 90, h: 90, markup: c(45, 45, 42) + c(45, 45, 24, "none") + c(45, 45, 5, INK) + l(45, 45, 80, 80), keywords: "tv antenna" },

  // ---------- Basement & Utilities ----------
  { id: "park-bay", name: "Parking bay", category: "Basement & Utilities", w: 250, h: 500, markup: p("M0 0 V500 H250 V0") + r(30, 470, 190, 14, 3), keywords: "car slot space garage" },
  { id: "park-bay-car", name: "Parking bay with car", category: "Basement & Utilities", w: 250, h: 500, markup: p("M0 0 V500 H250 V0") + `<g transform="translate(35 25)">${carMarkup}</g>`, keywords: "car slot space garage parked" },
  { id: "park-row", name: "Parking row (5 bays)", category: "Basement & Utilities", w: 1250, h: 500, markup: p("M0 0 V500 H1250 V0") + lines([250, 500, 750, 1000], 0, 500), keywords: "car slots spaces garage" },
  { id: "park-accessible", name: "Accessible parking bay", category: "Basement & Utilities", w: 370, h: 500, markup: p("M0 0 V500 H370 V0") + l(250, 0, 250, 500) + hatch(250, 0, 120, 500, 24) + c(125, 250, 50, "none") + l(125, 200, 125, 250) + l(125, 250, 160, 290), keywords: "disabled wheelchair car slot" },
  { id: "park-bike", name: "Motorbike bay", category: "Basement & Utilities", w: 100, h: 220, markup: p("M0 0 V220 H100 V0") + `<g transform="translate(15 15)">${SYMBOLS.find((s) => s.id === "motorbike")!.markup}</g>`.replace(/^<g transform="translate\(15 15\)">/, `<g transform="translate(15 14) scale(0.99 0.99)">`), keywords: "bike scooter slot" },
  { id: "bike-rack", name: "Bicycle rack", category: "Basement & Utilities", w: 220, h: 60, markup: r(0, 0, 220, 60, 3, "none") + [20, 60, 100, 140, 180].map((x) => p(`M${x} 6 v48 M${x - 10} 6 h20`)).join("") },
  { id: "ramp", name: "Car ramp", category: "Basement & Utilities", w: 400, h: 1200, markup: r(0, 0, 400, 1200, 0, "none") + lines([100, 300], 0, 1200) + [160, 420, 680, 940].map((y) => p(`M130 ${y} L200 ${y - 70} L270 ${y}`)).join("") + [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100].map((y) => l(0, y, 100, y) + l(300, y, 400, y)).join(""), keywords: "slope entry exit basement driveway" },
  { id: "arrow-drive", name: "Direction arrow", category: "Basement & Utilities", w: 70, h: 220, markup: p("M35 10 L65 70 H46 V210 H24 V70 H5 Z", "#fff"), keywords: "traffic road marking" },
  { id: "speed-breaker", name: "Speed breaker", category: "Basement & Utilities", w: 420, h: 40, markup: r(0, 0, 420, 40, 8, "none") + lines([20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320, 350, 380, 400], 4, 36), keywords: "bump road" },
  { id: "boom", name: "Boom barrier (gate)", category: "Basement & Utilities", w: 460, h: 50, markup: r(0, 5, 60, 40, 4) + r(60, 17, 400, 16, 2, "none") + [100, 160, 220, 280, 340, 400].map((x) => l(x, 17, x + 24, 33)).join(""), keywords: "entrance security" },
  { id: "guard-booth", name: "Security cabin", category: "Basement & Utilities", w: 220, h: 220, markup: r(0, 0, 220, 220, 3) + r(14, 14, 192, 192, 0, "none") + r(80, 206, 60, 14, 0, "none") + l(14, 100, 90, 100), keywords: "guard gate house" },
  { id: "transformer", name: "Transformer", category: "Basement & Utilities", w: 220, h: 200, markup: r(0, 0, 220, 200, 4) + r(14, 14, 192, 172, 2, "none") + c(70, 100, 38) + c(150, 100, 38) + p("M62 88 L78 100 L62 100 L78 114", "none") + p("M142 88 L158 100 L142 100 L158 114", "none") + lines([30, 40, 50], 186, 200), keywords: "electrical substation hv lv power" },
  { id: "switchboard", name: "Main switch board", category: "Basement & Utilities", w: 240, h: 60, markup: r(0, 0, 240, 60, 2) + lines([60, 120, 180], 0, 60) + [30, 90, 150, 210].map((x) => r(x - 14, 14, 28, 32, 2, "none")).join(""), keywords: "mdb panel electrical" },
  { id: "generator-large", name: "Generator (room set)", category: "Basement & Utilities", w: 320, h: 140, markup: r(0, 0, 320, 140, 4) + r(12, 12, 200, 116, 3, "none") + c(262, 40, 22) + lines([236, 252, 268, 284], 80, 124) + r(40, 40, 60, 60, 3, "none") + r(116, 40, 60, 60, 3, "none"), keywords: "ips power backup diesel" },
  { id: "pump", name: "Water pump / motor", category: "Basement & Utilities", w: 90, h: 50, markup: r(0, 0, 90, 50, 3) + c(26, 25, 16) + c(26, 25, 5, INK) + r(52, 10, 28, 30, 3, "none") + l(80, 25, 90, 25), keywords: "motor water" },
  { id: "pump-set", name: "Pump set (2 motors)", category: "Basement & Utilities", w: 190, h: 110, markup: r(0, 0, 190, 110, 4, "none") + r(10, 10, 90, 40, 3) + c(36, 30, 14) + r(62, 18, 30, 24, 3, "none") + r(10, 60, 90, 40, 3) + c(36, 80, 14) + r(62, 68, 30, 24, 3, "none") + l(100, 30, 140, 30) + l(100, 80, 140, 80) + l(140, 30, 140, 80) + l(140, 55, 190, 55), keywords: "motor water booster" },
  { id: "reservoir", name: "Underground water tank", category: "Basement & Utilities", w: 420, h: 300, markup: r(0, 0, 420, 300, 4) + r(14, 14, 392, 272, 2, "none") + waves(40, 100, 340, 3) + c(60, 60, 20) + c(60, 60, 12, "none"), keywords: "reservoir cistern storage" },
  { id: "stp", name: "Sewage treatment (STP)", category: "Basement & Utilities", w: 400, h: 220, markup: r(0, 0, 400, 220, 4) + lines([130, 260], 0, 220) + c(65, 50, 24) + c(195, 50, 24) + c(330, 50, 24) + waves(20, 120, 100, 2) + waves(150, 120, 100, 2) + waves(285, 120, 100, 2), keywords: "septic sewer waste plant" },
  { id: "manhole", name: "Manhole", category: "Basement & Utilities", w: 70, h: 70, markup: c(35, 35, 33) + c(35, 35, 24, "none") + l(14, 35, 56, 35) + l(35, 14, 35, 56), keywords: "inspection chamber cover" },
  { id: "hydrant", name: "Fire hydrant / hose", category: "Basement & Utilities", w: 40, h: 40, markup: c(20, 20, 18) + l(8, 20, 32, 20) + l(20, 8, 20, 32) + c(20, 20, 5, INK), keywords: "fire safety" },
  { id: "fire-pump", name: "Fire pump room set", category: "Basement & Utilities", w: 220, h: 120, markup: r(0, 0, 220, 120, 4, "none") + r(12, 14, 90, 44, 3) + c(40, 36, 15) + r(112, 14, 90, 44, 3) + c(140, 36, 15) + r(12, 68, 190, 38, 3, "none") + c(40, 87, 10) + c(180, 87, 10), keywords: "firefighting sprinkler" },
  { id: "gas-bank", name: "Gas cylinder bank", category: "Basement & Utilities", w: 220, h: 140, markup: r(0, 0, 220, 140, 4, "none") + [0, 1, 2, 3, 4, 5].map((i) => c(32 + (i % 3) * 78, 38 + Math.floor(i / 3) * 62, 26) + c(32 + (i % 3) * 78, 38 + Math.floor(i / 3) * 62, 8, "none")).join(""), keywords: "lpg cylinders store" },
  { id: "column", name: "Structural column", category: "Basement & Utilities", w: 45, h: 45, markup: r(0, 0, 45, 45, 0, INK), keywords: "pillar beam structure rcc" },
  { id: "column-round", name: "Round column", category: "Basement & Utilities", w: 50, h: 50, markup: c(25, 25, 24, INK) },
  { id: "tile-60", name: "Floor tiles 60 × 60", category: "Basement & Utilities", w: 240, h: 240, markup: r(0, 0, 240, 240, 0, "none") + lines([60, 120, 180], 0, 240) + l(0, 60, 240, 60) + l(0, 120, 240, 120) + l(0, 180, 240, 180), keywords: "tiles flooring pattern grid" },
  { id: "tile-30", name: "Floor tiles 30 × 30", category: "Basement & Utilities", w: 240, h: 240, markup: r(0, 0, 240, 240, 0, "none") + lines([30, 60, 90, 120, 150, 180, 210], 0, 240) + [30, 60, 90, 120, 150, 180, 210].map((y) => l(0, y, 240, y)).join(""), keywords: "tiles flooring pattern grid bathroom" },
  { id: "tile-checker", name: "Checker tiles", category: "Basement & Utilities", w: 240, h: 240, markup: r(0, 0, 240, 240, 0, "none") + Array.from({ length: 16 }, (_, i) => ((Math.floor(i / 4) + (i % 4)) % 2 === 0 ? r((i % 4) * 60, Math.floor(i / 4) * 60, 60, 60, 0, INK) : "")).join(""), keywords: "tiles flooring pattern chess" },
  { id: "tile-wood", name: "Wooden floor planks", category: "Basement & Utilities", w: 300, h: 200, markup: r(0, 0, 300, 200, 0, "none") + [25, 50, 75, 100, 125, 150, 175].map((y) => l(0, y, 300, y)).join("") + [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7]].map(([i]) => l(60 + ((i * 97) % 200), i * 25, 60 + ((i * 97) % 200), i * 25 + 25)).join(""), keywords: "parquet flooring timber laminate" },
);

/** The order the library lists them in: the way a plan is drawn — doors first, then rooms one by one, then fittings. */
export const CATEGORIES = ["Doors & Windows", "Bedroom", "Bathroom", "Living & Dining", "Kitchen", "Rugs & Decor", "Office & Study", "Balcony & Parking", "Roof & Recreation", "Basement & Utilities", "Other Objects", "Electrical", "Lights & Fans", "Plumbing", "Staircases", "Elevators", "Annotations"];

const byId = new Map(SYMBOLS.map((s) => [s.id, s]));
export const symbolById = (id: string) => byId.get(id);

export const isWallSymbol = (s: SymbolDef | undefined) => !!s?.wallAxis;
