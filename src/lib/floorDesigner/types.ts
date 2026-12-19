/**
 * The floor-plan designer's document. One unit = 1 cm. Everything is plain data (no DOM), so undo/redo is just keeping old
 * copies of it, saving is JSON.stringify, and the SVG export is a pure function of it.
 */
export interface Pt {
  x: number;
  y: number;
}

interface Base {
  id: string;
  /** Elements sharing a groupId select and move together. */
  groupId?: string;
}

/** A wall: a straight segment with thickness; drawn as a real filled shape (see `wallPolygon`), not a line. */
export interface Wall extends Base {
  type: "wall";
  a: Pt;
  b: Pt;
  thickness: number;
}

/** A furniture piece / symbol. x,y = its centre; w,h = its size in cm; rot = degrees clockwise. */
export interface Item extends Base {
  type: "item";
  symbol: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flipX?: boolean;
  /** A door / window fixed to a wall: which wall, how far along it (0–1) and which side it opens to. It then follows the wall when the wall moves or stretches. */
  wallId?: string;
  t?: number;
  side?: 1 | -1;
}

export type TextAlign = "left" | "center" | "right";

/** Editable text. x,y is the anchor: the left / centre / right end of the first line (by `align`), at its vertical middle. */
export interface TextEl extends Base {
  type: "text";
  x: number;
  y: number;
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  align: TextAlign;
  color: string;
  rot: number;
}

export type El = Wall | Item | TextEl;

/** An SVG symbol the user uploaded. `markup` is the cleaned inner SVG; `w`,`h` its native size. */
export interface CustomSymbol {
  id: string;
  name: string;
  w: number;
  h: number;
  markup: string;
}

export interface Doc {
  version: 1;
  /** Back-to-front. */
  els: El[];
  customSymbols: CustomSymbol[];
}

export const EMPTY_DOC: Doc = { version: 1, els: [], customSymbols: [] };

export const INK = "#1c1b19";
export const FONTS = ["Inter, Arial, sans-serif", "Georgia, serif", "'Times New Roman', serif", "'Courier New', monospace", "Verdana, sans-serif", "'Trebuchet MS', sans-serif"] as const;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
