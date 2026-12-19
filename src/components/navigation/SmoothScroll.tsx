"use client";

import { useEffect } from "react";
import Lenis from "lenis";

let activeScroll: Lenis | undefined;

export function scrollToCollection(target: HTMLElement, onComplete: () => void, offset = 0) {
  if (!activeScroll || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  activeScroll.scrollTo(target, {
    offset,
    duration: 1.45,
    easing: (t) => (1 - Math.cos(Math.PI * t)) / 2,
    onComplete,
  });
  return true;
}

/**
 * Public site only — momentum/inertia scrolling (a short wheel flick keeps
 * gliding and settles with easing, instead of the browser's default
 * scroll-then-instant-stop). Mounted once in the `(public)` layout;
 * Admin/Portal deliberately don't get this (dense data tables and their
 * own internal scroll containers don't want the page itself hijacking the
 * wheel). Renders nothing — a pure side-effect that wires the whole
 * document's scrolling to Lenis for as long as this route group is mounted.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Touch devices already have native momentum scrolling; Lenis on top of it
    // only adds latency and fights the browser's own gestures.
    if (window.matchMedia("(pointer: coarse), (max-width: 1023.98px)").matches) return;

    // `autoRaf: true` lets Lenis drive its own internal rAF loop instead of
    // a second, separate one here — two independent per-frame loops (this
    // one plus Header's own scroll-position rAF) was doing duplicate work
    // and was part of what made scrolling feel glitchy/low-fps. A shorter
    // `duration` also matters more than it looks: it's the window (in
    // seconds) every wheel flick keeps recomputing scroll position and
    // repainting the fixed header's frosted background for — shorter means
    // less sustained per-frame work per gesture, not just a snappier feel.
    const lenis = new Lenis({
      duration: 0.8,
      easing: (t: number) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
      touchMultiplier: 1.4,
      autoRaf: true,
    });

    activeScroll = lenis;
    return () => {
      activeScroll = undefined;
      lenis.destroy();
    };
  }, []);

  // Every in-page link on the public site ("View floor plan", "Browse projects", "#enquire"…) glides to its
  // section instead of jumping. Runs after any link's own click handler, so one that already handled it is left alone.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, window.location.href);
      if (!url.hash || url.pathname !== window.location.pathname || url.search !== window.location.search) return;
      const section = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!section) return;
      e.preventDefault();
      // A section can mark the part worth landing on (e.g. the floor-plan drawing itself, past its heading) with
      // `data-scroll-focus`; that part then sits just under the fixed header. Otherwise: the section's own scroll-margin,
      // or the bar's height.
      const focus = section.querySelector<HTMLElement>("[data-scroll-focus]");
      const target = focus ?? section;
      const margin = focus ? 104 : parseFloat(getComputedStyle(section).scrollMarginTop) || 88;
      const done = () => history.replaceState(history.state, "", url.hash);
      if (!scrollToCollection(target, done, -margin)) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - margin, behavior: reduce ? "auto" : "smooth" });
        done();
      }
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
