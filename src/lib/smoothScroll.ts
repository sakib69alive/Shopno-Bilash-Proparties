/**
 * Animated scroll for in-page "Browse …" buttons on touch devices (the site's Lenis smooth scroll is switched off
 * there, so a hash link just jumps). Eases over ~0.9s, honours the target's `scroll-margin-top`, and stops the moment
 * the visitor touches or wheels. Returns false (so the caller keeps the native jump) when motion is reduced.
 *
 * `extraOffset` shifts the stopping point: positive = stop that many px earlier (scrolls less).
 */
export function animateScrollTo(target: HTMLElement, opts: { duration?: number; extraOffset?: number; onComplete?: () => void } = {}): boolean {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;

  const { duration = 900, extraOffset = 0, onComplete } = opts;
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const start = window.scrollY;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const end = Math.min(maxScroll, Math.max(0, start + target.getBoundingClientRect().top - margin - extraOffset));
  const distance = end - start;
  if (Math.abs(distance) < 2) {
    onComplete?.();
    return true;
  }

  let frame = 0;
  let t0 = 0;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function cancel() {
    cancelAnimationFrame(frame);
    window.removeEventListener("touchstart", cancel);
    window.removeEventListener("wheel", cancel);
  }

  function step(now: number) {
    if (!t0) t0 = now;
    const t = Math.min(1, (now - t0) / duration);
    window.scrollTo(0, start + distance * ease(t));
    if (t < 1) {
      frame = requestAnimationFrame(step);
    } else {
      cancel();
      onComplete?.();
    }
  }

  window.addEventListener("touchstart", cancel, { passive: true });
  window.addEventListener("wheel", cancel, { passive: true });
  frame = requestAnimationFrame(step);
  return true;
}
