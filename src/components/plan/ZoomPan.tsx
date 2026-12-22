"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_SCALE = 5;

/**
 * Pinch-to-zoom for a drawing, without zooming the whole page.
 *
 * The drawing is laid out BIGGER (its box grows to `scale × 100%`) inside a box that scrolls, instead of being stretched with a CSS
 * transform — so the browser draws the lines and lettering again at the new size and they stay sharp however far you zoom. Two fingers
 * zoom around the point between them, one finger moves the drawing, double-tap toggles a close-up, and the +/− buttons (and Ctrl + wheel)
 * do the same on a computer.
 *
 * It tells the page-swipe gesture to stay out (`data-no-swipe`, a pan touch-action, and no bubbling of its touches while zoomed in), so
 * moving around a zoomed plan never flips the page. Give it a size through `className`; the children fill it (`h-full w-full`).
 */
export function ZoomPan({
  children,
  renderContent,
  className,
  controls = true,
  extraControls,
  max = MAX_SCALE,
  label = "Floor plan",
  lowCost = false,
  side = false,
  doubleTap = true,
  focus,
}: {
  children?: ReactNode;
  renderContent?: (scale: number) => ReactNode;
  className?: string;
  /** The small + / − buttons. Off for a card that sits inside a button (pinch still works). */
  controls?: boolean;
  /** Extra round buttons shown just left of the zoom buttons (e.g. a rotate button). */
  extraControls?: ReactNode;
  max?: number;
  label?: string;
  /** Skip backdrop filters when zooming a detailed drawing. */
  lowCost?: boolean;
  /** Stack the buttons down the right edge instead of along the bottom. */
  side?: boolean;
  /** Off where a tap already means something (pressing a room). */
  doubleTap?: boolean;
  /** Glide to this point of the drawing (0..1) at this zoom; null glides back to the whole plan. The visitor can then drag from there. */
  focus?: { x: number; y: number; scale: number } | null;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(1);
  const [scale, setScale] = useState(1);
  // The point of the drawing (in the box's own 0..1 units) that must stay under the focal point after a zoom.
  const pending = useRef<{ cx: number; cy: number; fx: number; fy: number } | null>(null);
  const lastTap = useRef(0);
  const inner = useRef<HTMLDivElement>(null);
  // A touch session that ever had two fingers is a pinch, never a tap — lifting two fingers must not count as a double-tap.
  const multi = useRef(false);
  const tapStart = useRef<{ x: number; y: number; t: number } | null>(null);

  const zoomTo = useCallback(
    (next: number, focal?: { x: number; y: number }) => {
      const el = scroller.current;
      if (!el) return;
      const target = Math.min(max, Math.max(1, next));
      const prev = scaleRef.current;
      if (Math.abs(target - prev) < 0.001) return;
      const rect = el.getBoundingClientRect();
      const fx = focal ? focal.x - rect.left : rect.width / 2;
      const fy = focal ? focal.y - rect.top : rect.height / 2;
      pending.current = {
        cx: (el.scrollLeft + fx) / (rect.width * prev),
        cy: (el.scrollTop + fy) / (rect.height * prev),
        fx,
        fy,
      };
      scaleRef.current = target;
      setScale(target);
    },
    [max],
  );

  // Where the drawing was on screen before a glide, so it can be animated from there once it has been laid out at the new size.
  const glideFrom = useRef<{ left: number; top: number; scale: number } | null>(null);
  const focused = useRef(false);
  const glide = useCallback(() => {
    const el = scroller.current;
    const node = inner.current;
    const from = glideFrom.current;
    glideFrom.current = null;
    if (!el || !node || !from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.animate(
      [{ transformOrigin: "0 0", transform: `translate(${el.scrollLeft - from.left}px, ${el.scrollTop - from.top}px) scale(${from.scale / scaleRef.current})` }, { transformOrigin: "0 0", transform: "none" }],
      { duration: 420, easing: "cubic-bezier(0.25, 0.7, 0.25, 1)" },
    );
  }, []);

  const fx = focus?.x;
  const fy = focus?.y;
  const fs = focus?.scale;
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Nothing to undo if it was never moved for a focus (the visitor's own zoom is left alone).
    if (fs === undefined && !focused.current) return;
    focused.current = fs !== undefined;
    const target = Math.min(max, Math.max(1, fs ?? 1));
    const rect = el.getBoundingClientRect();
    const point = { cx: fx ?? 0.5, cy: fy ?? 0.5, fx: rect.width / 2, fy: rect.height / 2 };
    glideFrom.current = { left: el.scrollLeft, top: el.scrollTop, scale: scaleRef.current };
    if (Math.abs(target - scaleRef.current) < 0.001) {
      el.scrollLeft = point.cx * rect.width * target - point.fx;
      el.scrollTop = point.cy * rect.height * target - point.fy;
      glide();
      return;
    }
    pending.current = point;
    scaleRef.current = target;
    setScale(target);
  }, [fx, fy, fs, max, glide]);

  // After the bigger box is laid out, put the pinched point back under the fingers.
  useLayoutEffect(() => {
    const el = scroller.current;
    const p = pending.current;
    if (!el || !p) return;
    pending.current = null;
    const rect = el.getBoundingClientRect();
    el.scrollLeft = p.cx * rect.width * scale - p.fx;
    el.scrollTop = p.cy * rect.height * scale - p.fy;
    glide();
  }, [scale, glide]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let startDist = 0;
    let startScale = 1;
    let pinchBounds: DOMRect | null = null;
    let paintFrame = 0;
    // While two fingers are down the drawing is only scaled with a transform (smooth, no re-layout); it is laid out for real when they lift.
    let live: { target: number; fx: number; fy: number } | null = null;

    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const mid = (e: TouchEvent) => ({ x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 });

    function paintPinch() {
      paintFrame = 0;
      const node = inner.current;
      if (!node || !live) return;
      node.style.transformOrigin = `${el!.scrollLeft + live.fx}px ${el!.scrollTop + live.fy}px`;
      node.style.transform = `scale(${live.target / startScale})`;
    }

    function onStart(e: TouchEvent) {
      if (e.touches.length >= 2) multi.current = true;
      if (e.touches.length === 2) {
        startDist = dist(e);
        startScale = scaleRef.current;
        pinchBounds = el!.getBoundingClientRect();
      }
    }
    function onMove(e: TouchEvent) {
      if (e.touches.length !== 2 || startDist === 0 || !pinchBounds) return;
      e.preventDefault(); // our pinch, not the browser's page zoom
      const m = mid(e);
      const target = Math.min(max, Math.max(1, startScale * (dist(e) / startDist)));
      const fx = m.x - pinchBounds.left;
      const fy = m.y - pinchBounds.top;
      live = { target, fx, fy };
      if (!paintFrame) paintFrame = requestAnimationFrame(paintPinch);
    }
    function onEnd(e: TouchEvent) {
      if (e.touches.length < 2 && startDist !== 0) {
        startDist = 0;
        cancelAnimationFrame(paintFrame);
        paintFrame = 0;
        const node = inner.current;
        if (node) {
          node.style.transform = "";
          node.style.transformOrigin = "";
        }
        if (live) {
          const box = el!.getBoundingClientRect();
          zoomTo(live.target, { x: box.left + live.fx, y: box.top + live.fy });
          live = null;
        }
      }
    }
    function onWheel(e: WheelEvent) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomTo(scaleRef.current * Math.exp(-e.deltaY / 200), { x: e.clientX, y: e.clientY });
    }

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(paintFrame);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, [max, zoomTo]);

  // A zoomed-in plan owns its touches: a viewer behind it (the photo carousel) must not take a swipe as "next".
  const onTouchStartTap = (e: React.TouchEvent) => {
    if (e.touches.length === 1) tapStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp };
    keepTouches(e);
  };
  const keepTouches = (e: React.TouchEvent) => {
    if (scaleRef.current > 1.001 || e.touches.length > 1) e.stopPropagation();
  };

  function onDoubleTap(e: React.TouchEvent) {
    const wasMulti = multi.current;
    if (e.touches.length === 0) multi.current = false;
    const start = tapStart.current;
    if (e.touches.length === 0) tapStart.current = null;
    if (!controls || !doubleTap || wasMulti || !start || e.changedTouches.length !== 1) {
      lastTap.current = 0;
      return;
    }
    const now = e.timeStamp;
    const t = e.changedTouches[0];
    // only a quick, still tap counts
    if (now - start.t > 280 || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 12) {
      lastTap.current = 0;
      return;
    }
    if (lastTap.current > 0 && now - lastTap.current < 300) {
      lastTap.current = 0;
      zoomTo(scaleRef.current > 1.05 ? 1 : 2.5, { x: t.clientX, y: t.clientY });
    } else {
      lastTap.current = now;
    }
  }

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <div
        ref={scroller}
        data-no-swipe
        role="group"
        aria-label={`${label} — pinch to zoom`}
        onTouchStart={onTouchStartTap}
        onTouchMove={keepTouches}
        onTouchEnd={(e) => {
          keepTouches(e);
          onDoubleTap(e);
        }}
        style={{ touchAction: "pan-x pan-y" }}
        // Containing the overscroll only while zoomed lets a swipe on the whole plan still turn the carousel behind it.
        className={cn("no-scrollbar absolute inset-0 overflow-auto", scale > 1.01 && "overscroll-contain")}
      >
        <div ref={inner} style={{ width: `${scale * 100}%`, height: `${scale * 100}%` }}>
          {renderContent ? renderContent(scale) : children}
        </div>
      </div>
      {controls && (
        <div className={cn("absolute flex items-center gap-1.5", side ? "top-1/2 right-0 -translate-y-1/2 flex-col-reverse" : "right-3 bottom-3", lowCost && "[&>button]:bg-black/75 [&>button]:backdrop-filter-none")}>
          {extraControls}
          {scale > 1.01 && (
            <button
              type="button"
              onClick={() => zoomTo(1)}
              aria-label="Reset zoom"
              className={cn("flex h-9 items-center justify-center rounded-full bg-black/55 text-xs font-semibold text-white backdrop-blur transition-transform active:scale-90", side ? "w-9 border border-white/25" : "px-3")}
            >
              {side ? <RotateCcw aria-hidden className="size-4" /> : `${Math.round(scale * 100)}% · Reset`}
            </button>
          )}
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => zoomTo(scaleRef.current / 1.5)}
            disabled={scale <= 1.01}
            className={cn("flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-transform active:scale-90 disabled:opacity-40", side && "border border-white/25")}
          >
            <Minus aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => zoomTo(scaleRef.current * 1.5)}
            disabled={scale >= max - 0.01}
            className={cn("flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-transform active:scale-90 disabled:opacity-40", side && "border border-white/25")}
          >
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
