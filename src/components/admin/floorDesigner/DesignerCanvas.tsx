"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Background } from "@/lib/floorDesigner/background";
import { boundsOf, dist, moveEl, nearestEndpoint, nearestWall, pointsAttr, projectOnWall, rotateAbout, snapAngle, snapTo, textBox, textSize, wallFixture, wallPolygon, wallPolygons } from "@/lib/floorDesigner/geometry";
import { itemTransform, paintOrder } from "@/lib/floorDesigner/exportSvg";
import { symbolById } from "@/lib/floorDesigner/symbols";
import { scaleEls, selectionCenter, stretchEls, type StretchRect } from "@/lib/floorDesigner/actions";
import { INK, uid, type Doc, type El, type Item, type Pt, type TextEl, type Wall } from "@/lib/floorDesigner/types";
import type { Designer } from "./useDesigner";
import { GRID, toWorld, withGroups, type DesignerSettings, type Tool, type View } from "./shared";

const ACCENT = "#1f8a5f";

type Drag =
  | { kind: "pan"; sx: number; sy: number; px: number; py: number }
  | { kind: "move"; start: Pt; ids: string[]; base: El[] }
  | { kind: "marquee"; start: Pt; shift: boolean }
  | { kind: "wallEnd"; id: string; end: "a" | "b"; origin: Pt; linked: { id: string; end: "a" | "b" }[] }
  | { kind: "resize"; id: string; base: Item }
  | { kind: "font"; id: string; base: TextEl; startDist: number }
  | { kind: "rotate"; id: string }
  | { kind: "stretchWindow"; start: Pt }
  | { kind: "stretchMove"; start: Pt; base: El[]; rect: StretchRect }
  | { kind: "wallMove"; id: string; base: Wall; linkA: { id: string; end: "a" | "b" }[]; linkB: { id: string; end: "a" | "b" }[]; start: Pt }
  | { kind: "fixtureMove"; id: string; base: Item; start: Pt }
  | { kind: "scale"; ids: string[]; base: El[]; center: Pt; startDist: number }
  | { kind: "rect"; start: Pt }
  | { kind: "bg"; start: Pt; bx: number; by: number };

interface Props {
  designer: Designer;
  selection: string[];
  setSelection: (ids: string[]) => void;
  tool: Tool;
  setTool: (t: Tool) => void;
  placing: string | null;
  setPlacing: (id: string | null) => void;
  view: View;
  setView: (v: View | ((old: View) => View)) => void;
  settings: DesignerSettings;
  bg: Background | null;
  setBg: (b: Background | null) => void;
  panHeld: boolean;
  onTextCreated: () => void;
  stretchArea: StretchRect | null;
  setStretchArea: (r: StretchRect | null) => void;
}

export function DesignerCanvas({ designer, selection, setSelection, tool, setTool, placing, setPlacing, view, setView, settings, bg, setBg, panHeld, onTextCreated, stretchArea, setStretchArea }: Props) {
  const { doc } = designer;
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [drawing, setDrawing] = useState<Pt | null>(null); // start of the wall being drawn
  const [rectDrag, setRectDrag] = useState<{ a: Pt; b: Pt } | null>(null);
  const [marquee, setMarquee] = useState<{ a: Pt; b: Pt } | null>(null);
  const [snapDot, setSnapDot] = useState<Pt | null>(null);
  const k = view.k;

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Wheel zooms around the pointer (needs a non-passive listener to stop the page scrolling).
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      setView((v) => {
        const nk = Math.min(8, Math.max(0.04, v.k * Math.exp(-e.deltaY * 0.0016)));
        const wx = (sx - v.px) / v.k;
        const wy = (sy - v.py) / v.k;
        return { k: nk, px: sx - wx * nk, py: sy - wy * nk };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Escape" || e.key === "Enter") && (drawing || rectDrag)) {
        setDrawing(null);
        setRectDrag(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawing, rectDrag]);

  // Leaving the wall tool ends any wall in progress.
  useEffect(() => {
    if (tool !== "wall") setDrawing(null);
  }, [tool]);

  const world = useCallback(
    (e: { clientX: number; clientY: number }) => {
      const rect = svgRef.current!.getBoundingClientRect();
      return toWorld(view, e.clientX - rect.left, e.clientY - rect.top);
    },
    [view],
  );

  /** Snaps a point being placed: to a wall end first, then 15° around `from`, then the grid. Alt switches snapping off. */
  const snapPoint = useCallback(
    (raw: Pt, from: Pt | null, free: boolean, skipId?: string): { p: Pt; hit: boolean } => {
      if (free) return { p: raw, hit: false };
      const ep = nearestEndpoint(doc.els, raw, 14 / k, skipId);
      if (ep) return { p: { x: ep.x, y: ep.y }, hit: true };
      let p = raw;
      if (from && settings.angle) {
        p = snapAngle(from, raw);
        if (settings.grid) {
          const d = dist(from, p);
          const rounded = snapTo(d, 5);
          if (d > 0) p = { x: from.x + ((p.x - from.x) * rounded) / d, y: from.y + ((p.y - from.y) * rounded) / d };
        }
      } else if (settings.grid) p = { x: snapTo(raw.x, GRID), y: snapTo(raw.y, GRID) };
      return { p, hit: false };
    },
    [doc.els, k, settings.angle, settings.grid],
  );

  const symbolSize = useCallback(
    (id: string) => symbolById(id) ?? doc.customSymbols.find((c) => c.id === id),
    [doc.customSymbols],
  );

  /** Where a symbol would land at this point: doors and windows lock onto the nearest wall and turn to face the side the pointer is on. */
  const placeItem = useCallback(
    (symbolId: string, raw: Pt, free: boolean): Item | null => {
      const sym = symbolSize(symbolId);
      if (!sym) return null;
      const built = symbolById(symbolId);
      if (built?.wallAxis) {
        const nw = nearestWall(doc.els, raw, 70 / Math.max(k, 0.3));
        if (nw) {
          const { t, side } = projectOnWall(nw.wall, raw);
          const f = wallFixture(nw.wall, t, side, sym.w, sym.h, built.wallAxis);
          return { id: uid(), type: "item", symbol: symbolId, ...f, w: sym.w, h: sym.h, wallId: nw.wall.id, t, side };
        }
      }
      const { p } = snapPoint(raw, null, free);
      return { id: uid(), type: "item", symbol: symbolId, x: p.x, y: p.y, w: sym.w, h: sym.h, rot: 0 };
    },
    [doc.els, k, snapPoint, symbolSize],
  );

  const addEls = (els: El[], select = true) => {
    designer.commit((d) => ({ ...d, els: [...d.els, ...els] }));
    if (select) setSelection(els.map((e) => e.id));
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current!;
    const p = world(e);
    const free = e.altKey;

    if (e.button === 1 || panHeld || tool === "pan" || e.button === 2) {
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, px: view.px, py: view.py };
      return;
    }
    if (e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);

    if (tool === "background") {
      if (bg) {
        designer.begin();
        drag.current = { kind: "bg", start: p, bx: bg.x, by: bg.y };
      }
      return;
    }

    if (tool === "stretch") {
      // Drag a window round the part to move; then drag inside it to stretch (everything inside moves, nothing is resized).
      if (stretchArea && p.x >= Math.min(stretchArea.a.x, stretchArea.b.x) && p.x <= Math.max(stretchArea.a.x, stretchArea.b.x) && p.y >= Math.min(stretchArea.a.y, stretchArea.b.y) && p.y <= Math.max(stretchArea.a.y, stretchArea.b.y)) {
        designer.begin();
        drag.current = { kind: "stretchMove", start: p, base: doc.els, rect: stretchArea };
      } else {
        setStretchArea(null);
        drag.current = { kind: "stretchWindow", start: p };
        setMarquee({ a: p, b: p });
      }
      return;
    }

    if (placing) {
      const item = placeItem(placing, p, free);
      if (item) {
        addEls([item]);
        if (!e.shiftKey) {
          setPlacing(null);
          setTool("select");
        }
      }
      return;
    }

    if (tool === "text") {
      const { p: at } = snapPoint(p, null, free);
      const t: TextEl = { id: uid(), type: "text", x: at.x, y: at.y, text: "Room name", fontFamily: "Inter, Arial, sans-serif", fontSize: 28, bold: true, align: "center", color: INK, rot: 0 };
      addEls([t]);
      setTool("select");
      onTextCreated();
      return;
    }

    if (tool === "wall") {
      const { p: at } = snapPoint(p, drawing, free);
      if (!drawing) setDrawing(at);
      else if (dist(drawing, at) >= 2) {
        const wall: Wall = { id: uid(), type: "wall", a: drawing, b: at, thickness: settings.wallThickness };
        designer.commit((d) => ({ ...d, els: [...d.els, wall] }));
        setDrawing(at);
      }
      return;
    }

    if (tool === "rect") {
      const { p: at } = snapPoint(p, null, free);
      drag.current = { kind: "rect", start: at };
      setRectDrag({ a: at, b: at });
      return;
    }

    // ----- select tool -----
    const hit = (e.target as Element).closest?.("[data-handle],[data-el]") as SVGElement | null;
    const handle = hit?.getAttribute("data-handle");
    const id = hit?.getAttribute("data-el") ?? hit?.getAttribute("data-owner");
    const single = selection.length === 1 ? doc.els.find((x) => x.id === selection[0]) : undefined;

    if (handle === "scale" && selection.length > 0) {
      const center = selectionCenter(doc, selection);
      if (center) {
        designer.begin();
        drag.current = { kind: "scale", ids: selection, base: doc.els.filter((x) => selection.includes(x.id)), center, startDist: Math.max(5, dist(p, center)) };
        return;
      }
    }

    if (handle && id && single && single.id === id) {
      designer.begin();
      if (handle === "wa" || handle === "wb") {
        const w = single as Wall;
        const end = handle === "wa" ? "a" : "b";
        const origin = w[end];
        const linked: { id: string; end: "a" | "b" }[] = [];
        for (const o of doc.els) {
          if (o.type !== "wall" || o.id === w.id) continue;
          if (dist(o.a, origin) < 0.6) linked.push({ id: o.id, end: "a" });
          if (dist(o.b, origin) < 0.6) linked.push({ id: o.id, end: "b" });
        }
        drag.current = { kind: "wallEnd", id: w.id, end, origin, linked };
      } else if (handle === "resize" && single.type === "item") drag.current = { kind: "resize", id: single.id, base: single };
      else if (handle === "font" && single.type === "text") drag.current = { kind: "font", id: single.id, base: single, startDist: Math.max(5, dist(p, { x: single.x, y: single.y })) };
      else if (handle === "rotate") drag.current = { kind: "rotate", id: single.id };
      return;
    }

    if (id) {
      let ids: string[];
      if (e.shiftKey) {
        ids = selection.includes(id) ? selection.filter((s) => s !== id) : [...selection, id];
        ids = withGroups(doc.els, ids);
        setSelection(ids);
        if (!ids.includes(id)) return;
      } else {
        ids = selection.includes(id) ? selection : withGroups(doc.els, [id]);
        if (!selection.includes(id)) setSelection(ids);
      }
      designer.begin();
      const only = ids.length === 1 ? doc.els.find((x) => x.id === ids[0]) : undefined;
      if (only?.type === "wall" && !free) {
        // Moving one wall slides it sideways; the walls joined to its ends stretch to follow — that is how a room is resized.
        const linked = (pt: Pt) => doc.els.flatMap((o) => (o.type === "wall" && o.id !== only.id ? [dist(o.a, pt) < 0.6 ? { id: o.id, end: "a" as const } : null, dist(o.b, pt) < 0.6 ? { id: o.id, end: "b" as const } : null].filter((x): x is { id: string; end: "a" | "b" } => !!x) : []));
        drag.current = { kind: "wallMove", id: only.id, base: only, linkA: linked(only.a), linkB: linked(only.b), start: p };
      } else if (only?.type === "item" && symbolById(only.symbol)?.wallAxis && !free) drag.current = { kind: "fixtureMove", id: only.id, base: only, start: p };
      else drag.current = { kind: "move", start: p, ids, base: doc.els.filter((x) => ids.includes(x.id)) };
      return;
    }

    if (!e.shiftKey) setSelection([]);
    drag.current = { kind: "marquee", start: p, shift: e.shiftKey };
    setMarquee({ a: p, b: p });
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (d?.kind === "pan") {
      setView((v) => ({ ...v, px: d.px + (e.clientX - d.sx), py: d.py + (e.clientY - d.sy) }));
      return;
    }
    const p = world(e);
    const free = e.altKey;
    setCursor(p);

    if (!d) {
      if (tool === "wall") setSnapDot(snapPoint(p, drawing, free).hit ? snapPoint(p, drawing, free).p : null);
      else setSnapDot(null);
      return;
    }

    if (d.kind === "move") {
      let dx = p.x - d.start.x;
      let dy = p.y - d.start.y;
      if (settings.grid && !free) {
        dx = snapTo(dx, GRID);
        dy = snapTo(dy, GRID);
      }
      const baseById = new Map(d.base.map((b) => [b.id, b]));
      designer.live((cur) => ({ ...cur, els: cur.els.map((el) => (baseById.has(el.id) ? moveEl(baseById.get(el.id)!, dx, dy) : el)) }));
    } else if (d.kind === "stretchWindow") {
      setMarquee({ a: d.start, b: p });
    } else if (d.kind === "stretchMove") {
      let dx = p.x - d.start.x;
      let dy = p.y - d.start.y;
      // Keep to one direction (the larger pull) so the room stays square; Alt lets it go any way.
      if (!free) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      if (settings.grid && !free) {
        dx = snapTo(dx, GRID);
        dy = snapTo(dy, GRID);
      }
      const els = stretchEls(d.base, d.rect, dx, dy);
      designer.live((cur) => ({ ...cur, els }));
    } else if (d.kind === "wallMove") {
      const wdx = d.base.b.x - d.base.a.x;
      const wdy = d.base.b.y - d.base.a.y;
      const len = Math.hypot(wdx, wdy) || 1;
      const nx = -wdy / len;
      const ny = wdx / len;
      let shift = (p.x - d.start.x) * nx + (p.y - d.start.y) * ny;
      if (settings.grid && !free) shift = snapTo(shift, GRID);
      const vx = nx * shift;
      const vy = ny * shift;
      const a2 = { x: d.base.a.x + vx, y: d.base.a.y + vy };
      const b2 = { x: d.base.b.x + vx, y: d.base.b.y + vy };
      designer.live((cur) => ({
        ...cur,
        els: cur.els.map((el) => {
          if (el.type !== "wall") return el;
          if (el.id === d.id) return { ...el, a: a2, b: b2 };
          const la = d.linkA.find((l) => l.id === el.id);
          const lb = d.linkB.find((l) => l.id === el.id);
          let out = el;
          if (la) out = { ...out, [la.end]: a2 };
          if (lb) out = { ...out, [lb.end]: b2 };
          return out;
        }),
      }));
    } else if (d.kind === "fixtureMove") {
      const sym = symbolById(d.base.symbol)!;
      const nw = nearestWall(designer.docRef.current.els, p, 90 / Math.max(k, 0.3));
      if (nw && sym.wallAxis) {
        const { t, side } = projectOnWall(nw.wall, p);
        const f = wallFixture(nw.wall, t, side, d.base.w, d.base.h, sym.wallAxis);
        designer.live((cur) => ({ ...cur, els: cur.els.map((el) => (el.id === d.id && el.type === "item" ? { ...el, ...f, wallId: nw.wall.id, t, side } : el)) }));
      } else {
        const dx = p.x - d.start.x;
        const dy = p.y - d.start.y;
        designer.live((cur) => ({ ...cur, els: cur.els.map((el) => (el.id === d.id && el.type === "item" ? { ...el, x: d.base.x + dx, y: d.base.y + dy, wallId: undefined, t: undefined, side: undefined } : el)) }));
      }
    } else if (d.kind === "scale") {
      const factor = Math.min(20, Math.max(0.05, dist(p, d.center) / d.startDist));
      const scaled = new Map(scaleEls(d.base, factor, d.center).map((x) => [x.id, x]));
      designer.live((cur) => ({ ...cur, els: cur.els.map((el) => scaled.get(el.id) ?? el) }));
    } else if (d.kind === "marquee") {
      setMarquee({ a: d.start, b: p });
    } else if (d.kind === "rect") {
      setRectDrag({ a: d.start, b: snapPoint(p, null, free).p });
    } else if (d.kind === "bg" && bg) {
      setBg({ ...bg, x: d.bx + (p.x - d.start.x), y: d.by + (p.y - d.start.y) });
    } else if (d.kind === "wallEnd") {
      const wall = designer.docRef.current.els.find((x) => x.id === d.id) as Wall | undefined;
      if (!wall) return;
      const other = d.end === "a" ? wall.b : wall.a;
      const { p: at, hit } = snapPoint(p, other, free, d.id);
      setSnapDot(hit ? at : null);
      designer.live((cur) => ({
        ...cur,
        els: cur.els.map((el) => {
          if (el.type !== "wall") return el;
          if (el.id === d.id) return { ...el, [d.end]: at };
          const link = d.linked.find((l) => l.id === el.id);
          return link ? { ...el, [link.end]: at } : el;
        }),
      }));
    } else if (d.kind === "resize") {
      const local = rotateAbout(p, { x: d.base.x, y: d.base.y }, -d.base.rot);
      const lx = Math.abs(local.x - d.base.x);
      const ly = Math.abs(local.y - d.base.y);
      let w = Math.max(5, lx * 2);
      let h = Math.max(5, ly * 2);
      if (settings.lockAspect !== e.shiftKey) {
        const s = Math.max(w / d.base.w, h / d.base.h);
        w = d.base.w * s;
        h = d.base.h * s;
      }
      designer.live((cur) => ({ ...cur, els: cur.els.map((el) => (el.id === d.id && el.type === "item" ? { ...el, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 } : el)) }));
    } else if (d.kind === "font") {
      const size = Math.max(4, Math.min(400, d.base.fontSize * (dist(p, { x: d.base.x, y: d.base.y }) / d.startDist)));
      designer.live((cur) => ({ ...cur, els: cur.els.map((el) => (el.id === d.id && el.type === "text" ? { ...el, fontSize: Math.round(size * 2) / 2 } : el)) }));
    } else if (d.kind === "rotate") {
      const el = designer.docRef.current.els.find((x) => x.id === d.id);
      if (!el || el.type === "wall") return;
      let deg = (Math.atan2(p.y - el.y, p.x - el.x) * 180) / Math.PI + 90;
      if (!free) deg = Math.round(deg / 15) * 15;
      deg = ((deg % 360) + 360) % 360;
      designer.live((cur) => ({ ...cur, els: cur.els.map((x) => (x.id === d.id && x.type !== "wall" ? { ...x, rot: deg, ...(x.type === "item" ? { wallId: undefined, t: undefined, side: undefined } : {}) } : x)) }));
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* not captured */
    }
    if (!d) return;
    if (d.kind === "stretchWindow") {
      const m = marquee;
      setMarquee(null);
      if (m && Math.abs(m.a.x - m.b.x) > 10 && Math.abs(m.a.y - m.b.y) > 10) setStretchArea({ a: m.a, b: m.b });
      return;
    }
    if (d.kind === "stretchMove") {
      designer.end();
      const cur = designer.docRef.current;
      void cur;
      // Carry the window along with what moved, so the next pull starts from where the room now is.
      const p = world(e);
      let dx = p.x - d.start.x;
      let dy = p.y - d.start.y;
      if (!e.altKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      if (settings.grid && !e.altKey) {
        dx = snapTo(dx, GRID);
        dy = snapTo(dy, GRID);
      }
      setStretchArea({ a: { x: d.rect.a.x + dx, y: d.rect.a.y + dy }, b: { x: d.rect.b.x + dx, y: d.rect.b.y + dy } });
      return;
    }
    if (d.kind === "marquee") {
      const m = marquee;
      setMarquee(null);
      if (m) {
        const x0 = Math.min(m.a.x, m.b.x);
        const x1 = Math.max(m.a.x, m.b.x);
        const y0 = Math.min(m.a.y, m.b.y);
        const y1 = Math.max(m.a.y, m.b.y);
        if (x1 - x0 > 3 / k || y1 - y0 > 3 / k) {
          // Dragging left→right picks what is wholly inside the box; right→left ("crossing") also picks anything the box touches — easy for long walls.
          const crossing = m.b.x < m.a.x;
          const inside = doc.els.filter((el) => {
            const b = boundsOf([el]);
            if (!b) return false;
            return crossing ? b.x1 >= x0 && b.x0 <= x1 && b.y1 >= y0 && b.y0 <= y1 : b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1;
          });
          setSelection(withGroups(doc.els, d.shift ? [...new Set([...selection, ...inside.map((x) => x.id)])] : inside.map((x) => x.id)));
        }
      }
    } else if (d.kind === "rect") {
      const r = rectDrag;
      setRectDrag(null);
      if (r && Math.abs(r.a.x - r.b.x) > 20 && Math.abs(r.a.y - r.b.y) > 20) {
        const t = settings.wallThickness;
        const c = [r.a, { x: r.b.x, y: r.a.y }, r.b, { x: r.a.x, y: r.b.y }];
        addEls(c.map((pt, i) => ({ id: uid(), type: "wall", a: pt, b: c[(i + 1) % 4], thickness: t }) as Wall), true);
      }
    } else if (d.kind === "bg") {
      designer.end();
    } else {
      designer.end();
    }
    setSnapDot(null);
  };

  const onDoubleClick = () => {
    if (tool === "wall") setDrawing(null);
  };

  // ----- derived drawing bits -----
  const preview = useMemo(() => {
    if (tool === "wall" && drawing && cursor) {
      const { p } = snapPoint(cursor, drawing, false);
      return { a: drawing, b: p };
    }
    return null;
  }, [tool, drawing, cursor, snapPoint]);

  const ghost = useMemo(() => (placing && cursor ? placeItem(placing, cursor, false) : null), [placing, cursor, placeItem]);

  const gridLines = useMemo(() => {
    const x0 = -view.px / k;
    const y0 = -view.py / k;
    return { x0, y0, w: size.w / k, h: size.h / k };
  }, [view, k, size]);

  const wallShapes = useMemo(() => wallPolygons(doc.els), [doc.els]);
  const selected = new Set(selection);
  const single = selection.length === 1 ? doc.els.find((x) => x.id === selection[0]) : undefined;
  const hs = 6 / k; // handle radius in world units
  const sw = 1.5 / k;

  const renderEl = (el: El) => {
    if (el.type === "wall") return <polygon key={el.id} data-el={el.id} points={pointsAttr(wallShapes.get(el.id) ?? wallPolygon(el))} fill={INK} />;
    if (el.type === "item") {
      const sym = symbolSize(el.symbol);
      if (!sym) return null;
      return (
        <g key={el.id} data-el={el.id} transform={itemTransform(el, sym.w, sym.h)}>
          <rect x={0} y={0} width={sym.w} height={sym.h} fill="transparent" />
          <g dangerouslySetInnerHTML={{ __html: sym.markup }} />
        </g>
      );
    }
    const box = textBox(el);
    const anchor = el.align === "left" ? "start" : el.align === "right" ? "end" : "middle";
    return (
      <g key={el.id} data-el={el.id} transform={`rotate(${el.rot} ${el.x} ${el.y})`}>
        <rect x={el.x + box.x0} y={el.y + box.y0} width={box.w} height={box.h} fill="transparent" />
        <text x={el.x} y={el.y} fontFamily={el.fontFamily} fontSize={el.fontSize} fontWeight={el.bold ? 700 : 400} textAnchor={anchor} fill={el.color} style={{ userSelect: "none" }}>
          {textSize(el).lines.map((line, i) => (
            <tspan key={i} x={el.x} dy={i === 0 ? "0.35em" : "1.25em"}>
              {line || " "}
            </tspan>
          ))}
        </text>
      </g>
    );
  };

  const cursorStyle = panHeld || tool === "pan" ? "grab" : tool === "select" ? "default" : tool === "stretch" && stretchArea ? "move" : "crosshair";

  return (
    <svg
      ref={svgRef}
      className="bg-[#fbfaf6] block size-full touch-none select-none"
      style={{ cursor: cursorStyle }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDoubleClick={onDoubleClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      <defs>
        <pattern id="fd-grid-minor" width={50} height={50} patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" fill="none" stroke="#e7e3d8" strokeWidth={1 / k} />
        </pattern>
        <pattern id="fd-grid-major" width={500} height={500} patternUnits="userSpaceOnUse">
          <path d="M500 0H0V500" fill="none" stroke="#d6d1c2" strokeWidth={1.4 / k} />
        </pattern>
      </defs>
      <g transform={`translate(${view.px} ${view.py}) scale(${k})`}>
        {settings.showGrid && (
          <>
            {k > 0.12 && <rect x={gridLines.x0} y={gridLines.y0} width={gridLines.w} height={gridLines.h} fill="url(#fd-grid-minor)" pointerEvents="none" />}
            <rect x={gridLines.x0} y={gridLines.y0} width={gridLines.w} height={gridLines.h} fill="url(#fd-grid-major)" pointerEvents="none" />
          </>
        )}
        <path d={`M-30 0H30M0 -30V30`} stroke="#bdb7a5" strokeWidth={1 / k} pointerEvents="none" />

        {bg && bg.visible && (
          <image
            href={bg.src}
            x={bg.x}
            y={bg.y}
            width={bg.width}
            height={(bg.width * bg.pxH) / bg.pxW}
            preserveAspectRatio="none"
            opacity={bg.opacity}
            transform={bg.rotation ? `rotate(${bg.rotation} ${bg.x + bg.width / 2} ${bg.y + (bg.width * bg.pxH) / bg.pxW / 2})` : undefined}
            pointerEvents={tool === "background" ? "all" : "none"}
          />
        )}

        {paintOrder(doc.els).map(renderEl)}

        {/* selection outlines */}
        {doc.els.filter((el) => selected.has(el.id)).map((el) => {
          if (el.type === "wall") return <polygon key={`o-${el.id}`} points={pointsAttr(wallShapes.get(el.id) ?? wallPolygon(el))} fill="none" stroke={ACCENT} strokeWidth={sw * 1.4} pointerEvents="none" />;
          if (el.type === "item") return <rect key={`o-${el.id}`} x={el.x - el.w / 2} y={el.y - el.h / 2} width={el.w} height={el.h} fill="none" stroke={ACCENT} strokeWidth={sw} strokeDasharray={`${5 / k} ${4 / k}`} transform={`rotate(${el.rot} ${el.x} ${el.y})`} pointerEvents="none" />;
          const b = textBox(el);
          return <rect key={`o-${el.id}`} x={el.x + b.x0 - 4} y={el.y + b.y0} width={b.w + 8} height={b.h} fill="none" stroke={ACCENT} strokeWidth={sw} strokeDasharray={`${5 / k} ${4 / k}`} transform={`rotate(${el.rot} ${el.x} ${el.y})`} pointerEvents="none" />;
        })}

        {/* handles — one element selected */}
        {tool === "select" && single?.type === "wall" && (
          <>
            <circle data-handle="wa" data-owner={single.id} cx={single.a.x} cy={single.a.y} r={hs} fill="#fff" stroke={ACCENT} strokeWidth={sw} style={{ cursor: "move" }} />
            <circle data-handle="wb" data-owner={single.id} cx={single.b.x} cy={single.b.y} r={hs} fill="#fff" stroke={ACCENT} strokeWidth={sw} style={{ cursor: "move" }} />
          </>
        )}
        {tool === "select" && single?.type === "item" && (
          <g transform={`rotate(${single.rot} ${single.x} ${single.y})`}>
            {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => (
              <rect key={`${sx}${sy}`} data-handle="resize" data-owner={single.id} x={single.x + (sx * single.w) / 2 - hs} y={single.y + (sy * single.h) / 2 - hs} width={hs * 2} height={hs * 2} fill="#fff" stroke={ACCENT} strokeWidth={sw} style={{ cursor: "nwse-resize" }} />
            ))}
            <line x1={single.x} y1={single.y - single.h / 2} x2={single.x} y2={single.y - single.h / 2 - 26 / k} stroke={ACCENT} strokeWidth={sw} pointerEvents="none" />
            <circle data-handle="rotate" data-owner={single.id} cx={single.x} cy={single.y - single.h / 2 - 26 / k} r={hs * 1.5} fill={ACCENT} stroke="#fff" strokeWidth={sw} style={{ cursor: "grab" }} />
          </g>
        )}
        {tool === "select" && single?.type === "text" && (() => {
          const b = textBox(single);
          const top = single.y + b.y0;
          return (
            <g transform={`rotate(${single.rot} ${single.x} ${single.y})`}>
              <rect data-handle="font" data-owner={single.id} x={single.x + b.x0 + b.w + 4 - hs} y={top + b.h - hs} width={hs * 2} height={hs * 2} fill="#fff" stroke={ACCENT} strokeWidth={sw} style={{ cursor: "nwse-resize" }} />
              <line x1={single.x} y1={top} x2={single.x} y2={top - 26 / k} stroke={ACCENT} strokeWidth={sw} pointerEvents="none" />
              <circle data-handle="rotate" data-owner={single.id} cx={single.x} cy={top - 26 / k} r={hs * 1.5} fill={ACCENT} stroke="#fff" strokeWidth={sw} style={{ cursor: "grab" }} />
            </g>
          );
        })()}
        {tool === "select" && selection.length > 1 && (() => {
          const b = boundsOf(doc.els.filter((el) => selected.has(el.id)));
          return b ? (
            <>
              <rect x={b.x0 - 6} y={b.y0 - 6} width={b.x1 - b.x0 + 12} height={b.y1 - b.y0 + 12} fill="none" stroke={ACCENT} strokeWidth={sw} strokeDasharray={`${6 / k} ${4 / k}`} pointerEvents="none" />
              <rect data-handle="scale" data-owner={selection[0]} x={b.x1 + 6 - hs * 1.3} y={b.y1 + 6 - hs * 1.3} width={hs * 2.6} height={hs * 2.6} fill="#fff" stroke={ACCENT} strokeWidth={sw * 1.4} style={{ cursor: "nwse-resize" }} />
            </>
          ) : null;
        })()}

        {tool === "stretch" && stretchArea && (
          <rect x={Math.min(stretchArea.a.x, stretchArea.b.x)} y={Math.min(stretchArea.a.y, stretchArea.b.y)} width={Math.abs(stretchArea.a.x - stretchArea.b.x)} height={Math.abs(stretchArea.a.y - stretchArea.b.y)} fill="rgba(217,119,6,0.10)" stroke="#d97706" strokeWidth={2 / k} strokeDasharray={`${8 / k} ${5 / k}`} pointerEvents="none" />
        )}

        {/* previews */}
        {preview && (
          <>
            <polygon points={pointsAttr(wallPolygon({ id: "p", type: "wall", a: preview.a, b: preview.b, thickness: settings.wallThickness }))} fill={INK} opacity={0.35} pointerEvents="none" />
            <text x={(preview.a.x + preview.b.x) / 2} y={(preview.a.y + preview.b.y) / 2 - settings.wallThickness - 6 / k} fontSize={13 / k} textAnchor="middle" fill={ACCENT} fontWeight={700} pointerEvents="none">
              {lengthLabel(dist(preview.a, preview.b))}
            </text>
          </>
        )}
        {rectDrag && <rect x={Math.min(rectDrag.a.x, rectDrag.b.x)} y={Math.min(rectDrag.a.y, rectDrag.b.y)} width={Math.abs(rectDrag.a.x - rectDrag.b.x)} height={Math.abs(rectDrag.a.y - rectDrag.b.y)} fill="none" stroke={ACCENT} strokeWidth={settings.wallThickness} opacity={0.4} pointerEvents="none" />}
        {marquee && <rect x={Math.min(marquee.a.x, marquee.b.x)} y={Math.min(marquee.a.y, marquee.b.y)} width={Math.abs(marquee.a.x - marquee.b.x)} height={Math.abs(marquee.a.y - marquee.b.y)} fill={tool === "stretch" ? "rgba(217,119,6,0.10)" : "rgba(31,138,95,0.08)"} stroke={tool === "stretch" ? "#d97706" : ACCENT} strokeWidth={sw} strokeDasharray={marquee.b.x < marquee.a.x ? `${8 / k} ${5 / k}` : undefined} pointerEvents="none" />}
        {ghost && (() => {
          const sym = symbolSize(ghost.symbol);
          return sym ? <g transform={itemTransform(ghost, sym.w, sym.h)} opacity={0.55} pointerEvents="none" dangerouslySetInnerHTML={{ __html: sym.markup }} /> : null;
        })()}
        {snapDot && <circle cx={snapDot.x} cy={snapDot.y} r={7 / k} fill="none" stroke={ACCENT} strokeWidth={2 / k} pointerEvents="none" />}
      </g>
    </svg>
  );
}

/** "3.45 m (11′ 4″)" */
export function lengthLabel(cm: number): string {
  const totalIn = cm / 2.54;
  const ft = Math.floor(totalIn / 12);
  const inch = Math.round(totalIn - ft * 12);
  return `${(cm / 100).toFixed(2)} m (${inch === 12 ? ft + 1 : ft}′ ${inch === 12 ? 0 : inch}″)`;
}
