import "server-only";
import { prisma } from "@/lib/db";

/**
 * Admin → Website speed. Google's own "good / needs improvement / poor"
 * thresholds for Core Web Vitals, judged at the 75th percentile — i.e. the
 * speed that 3 out of 4 real visits were at least as good as. That's the
 * same bar Google Search uses, so a green result here means real phones
 * are fine, not just the developer's computer.
 */
export const SPEED_METRICS = [
  { key: "LCP", label: "Main content shows", hint: "How long until the big photo or heading is on screen.", good: 2500, poor: 4000, unit: "ms" },
  { key: "INP", label: "Responds to taps", hint: "How quickly the page reacts when someone taps a button or link.", good: 200, poor: 500, unit: "ms" },
  { key: "CLS", label: "Layout stays still", hint: "How much things jump around while the page loads (lower is better).", good: 0.1, poor: 0.25, unit: "" },
  { key: "FCP", label: "First thing appears", hint: "How long until anything at all appears on screen.", good: 1800, poor: 3000, unit: "ms" },
  { key: "TTFB", label: "Server answers", hint: "How long the server takes to start sending the page (hosting speed).", good: 800, poor: 1800, unit: "ms" },
] as const;
export type SpeedMetricKey = (typeof SPEED_METRICS)[number]["key"];
export type SpeedRating = "good" | "needs-work" | "poor" | "none";

export function rate(metric: SpeedMetricKey, value: number | null): SpeedRating {
  if (value === null) return "none";
  const m = SPEED_METRICS.find((x) => x.key === metric)!;
  return value <= m.good ? "good" : value <= m.poor ? "needs-work" : "poor";
}

export function formatMetric(metric: SpeedMetricKey, value: number | null): string {
  if (value === null) return "—";
  if (metric === "CLS") return value.toFixed(2);
  return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`;
}

function p75(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.75) - 1)];
}

export interface SpeedGroup {
  key: string;
  samples: number;
  values: Record<SpeedMetricKey, number | null>;
}

/** One page's worst measured value, for pointing at where a problem is. */
export interface SpeedSpot {
  path: string;
  value: number;
}

export interface SpeedReport {
  spots: Record<SpeedMetricKey, SpeedSpot[]>;
  days: number;
  total: number;
  overall: SpeedGroup;
  byDevice: SpeedGroup[];
  byConnection: SpeedGroup[];
  slowestPages: SpeedGroup[];
  litePercent: number | null;
  tableMissing: boolean;
}

type Row = { path: string; metric: string; value: number; device: string; connection: string; lite: boolean };

function group(key: string, rows: Row[]): SpeedGroup {
  const values = {} as Record<SpeedMetricKey, number | null>;
  for (const m of SPEED_METRICS) values[m.key] = p75(rows.filter((r) => r.metric === m.key).map((r) => r.value));
  return { key, samples: rows.filter((r) => r.metric === "LCP").length, values };
}

function groupBy(rows: Row[], pick: (r: Row) => string): SpeedGroup[] {
  const map = new Map<string, Row[]>();
  for (const r of rows) {
    const k = pick(r) || "Unknown";
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return [...map.entries()].map(([k, list]) => group(k, list));
}

/** Pages with a sample slower than the "good" line, worst first. Unlike "slowest pages" this needs only one visit. */
function slowSpots(rows: Row[]): Record<SpeedMetricKey, SpeedSpot[]> {
  const spots = {} as Record<SpeedMetricKey, SpeedSpot[]>;
  for (const m of SPEED_METRICS) {
    const worst = new Map<string, number>();
    for (const r of rows) if (r.metric === m.key && r.value > m.good) worst.set(r.path, Math.max(r.value, worst.get(r.path) ?? 0));
    spots[m.key] = [...worst.entries()].map(([path, value]) => ({ path, value })).sort((a, b) => b.value - a.value).slice(0, 3);
  }
  return spots;
}

export async function getSpeedReport(days: number): Promise<SpeedReport> {
  const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  let rows: Row[] = [];
  let tableMissing = false;
  try {
    rows = await prisma.speedSample.findMany({
      where: { occurredAt: { gte: from } },
      select: { path: true, metric: true, value: true, device: true, connection: true, lite: true },
      take: 200_000,
    });
  } catch {
    tableMissing = true;
  }

  const lcp = rows.filter((r) => r.metric === "LCP");
  const phones = rows.filter((r) => r.device === "Phone");
  return {
    spots: slowSpots(phones.length ? phones : rows),
    days,
    total: lcp.length,
    overall: group("All visits", rows),
    byDevice: groupBy(rows, (r) => r.device).sort((a, b) => b.samples - a.samples),
    byConnection: groupBy(rows, (r) => r.connection.toUpperCase()).sort((a, b) => b.samples - a.samples),
    slowestPages: groupBy(rows, (r) => r.path)
      .filter((g) => g.samples >= 3)
      .sort((a, b) => (b.values.LCP ?? 0) - (a.values.LCP ?? 0))
      .slice(0, 10),
    litePercent: lcp.length ? Math.round((lcp.filter((r) => r.lite).length / lcp.length) * 100) : null,
    tableMissing,
  };
}
