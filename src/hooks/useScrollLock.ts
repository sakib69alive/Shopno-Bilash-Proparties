"use client";

import { useEffect } from "react";

/**
 * Stops the page behind a full-screen viewer from scrolling — and, when the viewer closes, puts the page back exactly where it was.
 * Just switching the page's overflow off and on is not enough: some browsers throw the page back to the top when it is switched on again.
 */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const y = window.scrollY;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      // Once now, and once after the browser has re-laid the page out.
      window.scrollTo(0, y);
      requestAnimationFrame(() => window.scrollTo(0, y));
    };
  }, [active]);
}
