"use client";

import { Children, useRef, useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import styles from "./HomeM.module.css";

/**
 * The home page "Selected projects" slider (phone and computer). With
 * `autoplay` (Admin → Settings → Home page slider) it moves to the next
 * project every `seconds`, wrapping to the first. It holds still while the
 * visitor points at, touches or keyboard-focuses it, while it's off screen
 * or the tab is hidden, and never moves for visitors who ask for reduced
 * motion. A manual swipe or arrow tap restarts the countdown.
 */
export function ProjectRail({ children, autoplay = false, seconds = 5 }: { children: ReactNode; autoplay?: boolean; seconds?: number }) {
  const rail = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const count = Children.count(children);

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [touchTick, setTouchTick] = useState(0);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    function sync() {
      if (el?.clientWidth) {
        const next = Math.round(el.scrollLeft / el.clientWidth);
        setIndex(Math.max(0, Math.min(count - 1, next)));
      }
    }
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    el.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", sync);
    };
  }, [count]);

  useEffect(() => {
    if (!autoplay || count < 2) return;
    const el = root.current;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => setReducedMotion(media.matches);
    const onVisibility = () => setPageVisible(document.visibilityState === "visible");
    onMotion();
    onVisibility();
    media.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", onVisibility);
    const io = el ? new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 }) : null;
    if (el) io?.observe(el);
    return () => {
      media.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onVisibility);
      io?.disconnect();
    };
  }, [autoplay, count]);

  function move(direction: number) {
    const el = rail.current;
    if (!el || !el.clientWidth) return;
    const current = Math.round(el.scrollLeft / el.clientWidth);
    el.scrollTo({ left: ((current + direction + count) % count) * el.clientWidth });
  }

  const running = autoplay && count > 1 && inView && pageVisible && !reducedMotion && !hovered && !focused && !touching;
  const delay = Math.min(15, Math.max(3, seconds)) * 1000;

  // Re-armed on every slide change, so a manual swipe gets a full interval before the next automatic move.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => move(1), delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `move` only reads the ref and `count`
  }, [running, index, delay]);

  // After a touch, hold still for two intervals so the visitor isn't yanked mid-look. Every new touch restarts that wait.
  useEffect(() => {
    if (!touchTick) return;
    const timer = window.setTimeout(() => setTouching(false), delay * 2);
    return () => window.clearTimeout(timer);
  }, [touchTick, delay]);

  return (
    <div
      ref={root}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        setTouching(true);
        setTouchTick((n) => n + 1);
      }}
      onFocus={(e) => e.currentTarget.matches(":focus-visible, :has(:focus-visible)") && setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(false)}
    >
      <div ref={rail} className={styles.rail} role="group" aria-roledescription="carousel" aria-label="Selected projects">
        {children}
      </div>
      <div className="mt-5 flex items-center justify-between gap-2">
        <Link className={styles.action} href="/projects">View all projects <ArrowUpRight aria-hidden /></Link>
        {count > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <span aria-live={running ? "off" : "polite"} aria-atomic="true" className="mr-2 text-xs tracking-widest tabular-nums">{String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>
            <button type="button" className="grid size-11 place-items-center hover:text-white/70" aria-label="Previous project" onClick={() => move(-1)}>
              <ArrowLeft aria-hidden strokeWidth={1.4} />
            </button>
            <button type="button" className="grid size-11 place-items-center hover:text-white/70" aria-label="Next project" onClick={() => move(1)}>
              <ArrowRight aria-hidden strokeWidth={1.4} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
