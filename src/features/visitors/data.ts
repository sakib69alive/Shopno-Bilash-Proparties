import "server-only";
import { prisma } from "@/lib/db";
import { VISIT_SOURCES, type VisitSource } from "./classify";

/** Bangladesh has no daylight saving: Dhaka is always UTC+6. */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const VISIT_RANGES = [
  { key: "today", label: "Today", days: 0 },
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
  { key: "90", label: "90 days", days: 90 },
  { key: "365", label: "1 year", days: 365 },
] as const;
export type VisitRangeKey = (typeof VISIT_RANGES)[number]["key"];

/** "2026-12-18" for the Dhaka calendar day the moment falls on. */
export function dhakaDay(date: Date): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

export function dhakaHour(date: Date): number {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).getUTCHours();
}

/** "18 Dec, 14:05" in Dhaka time, whatever timezone the server runs in. */
export function formatDhakaTime(date: Date): string {
  const d = new Date(date.getTime() + DHAKA_OFFSET_MS);
  const month = d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${d.getUTCDate()} ${month}, ${time}`;
}

function startOfDhakaToday(now: Date): Date {
  const day = dhakaDay(now);
  return new Date(Date.parse(`${day}T00:00:00Z`) - DHAKA_OFFSET_MS);
}

export interface CountRow {
  key: string;
  label: string;
  visits: number;
  people: number;
}

export interface VisitSessionRow {
  id: string;
  startedAt: Date;
  source: VisitSource;
  qrCode: string;
  referrerHost: string;
  campaign: string;
  country: string;
  city: string;
  device: string;
  browser: string;
  landing: string;
  pages: number;
  returning: boolean;
}

export interface VisitorStats {
  rangeKey: VisitRangeKey;
  from: Date;
  pageViews: number;
  visits: number;
  people: number;
  today: { visits: number; people: number };
  sources: CountRow[];
  qrCodes: CountRow[];
  countries: CountRow[];
  cities: CountRow[];
  pages: CountRow[];
  devices: CountRow[];
  referrers: CountRow[];
  /** Visits per Dhaka day (or per month for the 1-year range), oldest first. */
  timeline: { key: string; label: string; visits: number }[];
  timelineUnit: "day" | "month";
  /** Visits by hour of day (Dhaka time), 0–23. */
  hours: number[];
  recent: VisitSessionRow[];
  tableMissing: boolean;
}

function tally(map: Map<string, { visits: Set<string>; people: Set<string> }>, key: string, sessionId: string, visitorId: string) {
  let entry = map.get(key);
  if (!entry) {
    entry = { visits: new Set(), people: new Set() };
    map.set(key, entry);
  }
  entry.visits.add(sessionId);
  entry.people.add(visitorId);
}

function rows(map: Map<string, { visits: Set<string>; people: Set<string> }>, label: (key: string) => string = (k) => k, limit = 10): CountRow[] {
  return [...map.entries()]
    .map(([key, v]) => ({ key, label: label(key), visits: v.visits.size, people: v.people.size }))
    .sort((a, b) => b.visits - a.visits || a.label.localeCompare(b.label))
    .slice(0, limit);
}

const SHORT_MONTH = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });
};
const SHORT_DAY = (key: string) => {
  const d = new Date(`${key}T00:00:00Z`);
  return `${d.getUTCDate()} ${d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}`;
};

export async function getVisitorStats(rangeKey: VisitRangeKey): Promise<VisitorStats> {
  const now = new Date();
  const todayStart = startOfDhakaToday(now);
  const range = VISIT_RANGES.find((r) => r.key === rangeKey) ?? VISIT_RANGES[2];
  const from = range.days === 0 ? todayStart : new Date(todayStart.getTime() - (range.days - 1) * DAY_MS);

  let views: Awaited<ReturnType<typeof prisma.siteVisit.findMany>> = [];
  let firstSeen = new Map<string, Date>();
  let tableMissing = false;
  try {
    views = await prisma.siteVisit.findMany({
      where: { occurredAt: { gte: from } },
      orderBy: { occurredAt: "asc" },
      take: 200_000,
    });
    // A visitor is "returning" if they had any page view before this range.
    const ids = [...new Set(views.map((v) => v.visitorId))];
    if (ids.length) {
      const earlier = await prisma.siteVisit.groupBy({
        by: ["visitorId"],
        where: { visitorId: { in: ids.slice(0, 5000) }, occurredAt: { lt: from } },
        _min: { occurredAt: true },
      });
      firstSeen = new Map(earlier.map((e) => [e.visitorId, e._min.occurredAt ?? from]));
    }
  } catch {
    tableMissing = true;
  }

  // Group page views into visits (sessions). A visit's source/location is its first page view's.
  const sessions = new Map<string, VisitSessionRow & { visitorId: string }>();
  for (const view of views) {
    const existing = sessions.get(view.sessionId);
    if (existing) {
      existing.pages += 1;
      continue;
    }
    sessions.set(view.sessionId, {
      id: view.sessionId,
      visitorId: view.visitorId,
      startedAt: view.occurredAt,
      source: (VISIT_SOURCES as readonly string[]).includes(view.source) ? (view.source as VisitSource) : "direct",
      qrCode: view.qrCode,
      referrerHost: view.referrerHost,
      campaign: view.campaign,
      country: view.country,
      city: view.city,
      device: view.device,
      browser: view.browser,
      landing: view.path,
      pages: 1,
      returning: firstSeen.has(view.visitorId),
    });
  }
  // Later visits by the same browser inside the range are "returning" too.
  const seenInRange = new Set<string>();
  for (const s of sessions.values()) {
    if (seenInRange.has(s.visitorId)) s.returning = true;
    seenInRange.add(s.visitorId);
  }

  const sourceMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  const qrMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  const countryMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  const cityMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  const deviceMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  const referrerMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  const timelineMap = new Map<string, number>();
  const hours = Array.from({ length: 24 }, () => 0);
  const todaySessions = new Set<string>();
  const todayPeople = new Set<string>();

  for (const s of sessions.values()) {
    tally(sourceMap, s.source, s.id, s.visitorId);
    if (s.source === "qr") tally(qrMap, s.qrCode || "qr", s.id, s.visitorId);
    tally(countryMap, s.country || "Unknown", s.id, s.visitorId);
    if (s.city) tally(cityMap, `${s.city}${s.country ? `, ${s.country}` : ""}`, s.id, s.visitorId);
    tally(deviceMap, s.device || "Unknown", s.id, s.visitorId);
    if (s.referrerHost) tally(referrerMap, s.referrerHost, s.id, s.visitorId);
    const day = dhakaDay(s.startedAt);
    const bucket = range.days > 90 ? day.slice(0, 7) : day;
    timelineMap.set(bucket, (timelineMap.get(bucket) ?? 0) + 1);
    hours[dhakaHour(s.startedAt)] += 1;
    if (s.startedAt >= todayStart) {
      todaySessions.add(s.id);
      todayPeople.add(s.visitorId);
    }
  }

  const pageMap = new Map<string, { visits: Set<string>; people: Set<string> }>();
  for (const view of views) tally(pageMap, view.path, view.sessionId, view.visitorId);

  // Every day (or month) in the range, including empty ones, so gaps show as gaps.
  const timeline: VisitorStats["timeline"] = [];
  const timelineUnit = range.days > 90 ? "month" : "day";
  if (timelineUnit === "month") {
    const start = new Date(`${dhakaDay(from).slice(0, 7)}-01T00:00:00Z`);
    const end = dhakaDay(now).slice(0, 7);
    for (let d = start; ; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
      const key = d.toISOString().slice(0, 7);
      timeline.push({ key, label: SHORT_MONTH(key), visits: timelineMap.get(key) ?? 0 });
      if (key >= end) break;
    }
  } else {
    const days = Math.max(1, range.days);
    for (let i = 0; i < days; i += 1) {
      const key = dhakaDay(new Date(from.getTime() + i * DAY_MS + DHAKA_OFFSET_MS / 2));
      timeline.push({ key, label: SHORT_DAY(key), visits: timelineMap.get(key) ?? 0 });
    }
  }

  const allSourceRows = rows(sourceMap, (k) => k, 10);
  const sources = VISIT_SOURCES.map((key) => allSourceRows.find((r) => r.key === key) ?? { key, label: key, visits: 0, people: 0 });

  return {
    rangeKey: range.key,
    from,
    pageViews: views.length,
    visits: sessions.size,
    people: new Set(views.map((v) => v.visitorId)).size,
    today: { visits: todaySessions.size, people: todayPeople.size },
    sources,
    qrCodes: rows(qrMap, (k) => k, 20),
    countries: rows(countryMap),
    cities: rows(cityMap),
    pages: rows(pageMap),
    devices: rows(deviceMap),
    referrers: rows(referrerMap),
    timeline,
    timelineUnit,
    hours,
    recent: [...sessions.values()].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, 60),
    tableMissing,
  };
}
