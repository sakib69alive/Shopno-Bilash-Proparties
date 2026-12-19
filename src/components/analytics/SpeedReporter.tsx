"use client";

import { useReportWebVitals } from "next/web-vitals";
import { isLiteMode } from "@/lib/perf/liteMode";

/**
 * Real visitors' speed (Admin → Website speed). The browser measures how
 * the page actually loaded and responded on that visitor's own phone and
 * network — Core Web Vitals — and this sends the numbers to `/api/track/speed`
 * in one small batch when the visitor leaves or hides the page. This is
 * what catches "fast on the developer's computer, slow in real life".
 */
const KEPT = new Set(["LCP", "INP", "CLS", "FCP", "TTFB"]);
let queue: { n: string; v: number; p: string }[] = [];
let wired = false;

function flush() {
  if (!queue.length) return;
  const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
  const body = JSON.stringify({ m: queue.slice(0, 10), c: connection?.effectiveType ?? "", l: isLiteMode() });
  queue = [];
  const blob = new Blob([body], { type: "application/json" });
  if (!navigator.sendBeacon?.("/api/track/speed", blob)) {
    void fetch("/api/track/speed", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  }
}

export function SpeedReporter() {
  useReportWebVitals((metric) => {
    if (!KEPT.has(metric.name)) return;
    queue.push({ n: metric.name, v: metric.value, p: location.pathname });
    if (!wired) {
      wired = true;
      addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
      addEventListener("pagehide", flush);
    }
  });
  return null;
}
