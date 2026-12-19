import Link from "next/link";
import { QrCode } from "lucide-react";
import { AdminText } from "@/components/admin/AdminLanguage";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { ColumnChart, Panel, RankedBars, StatTile } from "@/components/admin/visitors/VisitorCharts";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { SOURCE_HINTS, SOURCE_LABELS, type VisitSource } from "@/features/visitors/classify";
import { formatDhakaTime, getVisitorStats, VISIT_RANGES, type VisitRangeKey } from "@/features/visitors/data";

export const dynamic = "force-dynamic";

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

/**
 * Admin → Visitors: who visited the public website, when (Dhaka time),
 * from where, and how they found it — QR code, Google, Facebook, an ad
 * link or by typing the address. Fed by `VisitTracker` → `/api/track`.
 */
export default async function AdminVisitorsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "reports.view")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view website visitors." />
      </div>
    );
  }

  const { range } = await searchParams;
  const rangeKey = (VISIT_RANGES.some((r) => r.key === range) ? range : "30") as VisitRangeKey;
  const stats = await getVisitorStats(rangeKey);
  const sourceRows = stats.sources.map((r) => ({ ...r, label: SOURCE_LABELS[r.key as VisitSource] ?? r.key }));
  const qr = stats.sources.find((s) => s.key === "qr")?.visits ?? 0;
  const advertised = stats.sources.filter((s) => s.key === "qr" || s.key === "campaign" || s.key === "social").reduce((n, s) => n + s.visits, 0);

  return (
    <>
      <AdminPageHeader
        title={<AdminText>{"Website visitors"}</AdminText>}
        description={<AdminText>{"How many people visited the website, when, from where, and how they found it. Times are Bangladesh time. Your own visits while signed in to the admin panel are not counted."}</AdminText>}
        primaryAction={
          <Link href="/admin/visitors/qr" className="bg-accent text-accent-foreground hover:bg-accent-strong inline-flex min-h-10 items-center gap-2 rounded-md px-4 text-sm font-medium">
            <QrCode aria-hidden className="size-4" />
            <AdminText>{"Make a QR code"}</AdminText>
          </Link>
        }
        secondaryActions={
          <Link href="/admin/visitors/speed" className="border-border hover:bg-surface inline-flex min-h-10 items-center gap-2 rounded-md border px-4 text-sm font-medium">
            <AdminText>{"Website speed"}</AdminText>
          </Link>
        }
      >
        <nav className="flex flex-wrap gap-2" aria-label="Time range">
          {VISIT_RANGES.map((r) => (
            <Link
              key={r.key}
              href={`/admin/visitors?range=${r.key}`}
              aria-current={r.key === stats.rangeKey ? "page" : undefined}
              className={`min-h-9 rounded-full border px-4 py-1.5 text-sm ${r.key === stats.rangeKey ? "bg-accent text-accent-foreground border-accent" : "border-border text-fg-muted hover:text-fg"}`}
            >
              {r.label}
            </Link>
          ))}
        </nav>
      </AdminPageHeader>

      <div className="flex flex-col gap-4 p-4 sm:p-6">
        {stats.tableMissing && (
          <p className="border-border bg-surface-raised text-body-sm rounded-lg border p-4">
            <AdminText>{"Visitor counting isn't switched on in the database yet. Run the database update (npx prisma migrate deploy) once, then visits start appearing here."}</AdminText>
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatTile label="Visitors today" value={stats.today.people} hint={`${stats.today.visits} visits`} />
          <StatTile label="People" value={stats.people} hint="different phones / computers" />
          <StatTile label="Visits" value={stats.visits} hint="one visit = one sitting" />
          <StatTile label="Pages viewed" value={stats.pageViews} />
          <StatTile label="From QR codes" value={qr} hint={stats.visits ? `${Math.round((qr / stats.visits) * 100)}% of visits` : undefined} />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel
            title="How they found the website"
            note={stats.visits ? `${Math.round((advertised / stats.visits) * 100)}% came from your QR codes, ads or social media. Hover a row for what it means.` : undefined}
          >
            <RankedBars rows={sourceRows} hints={SOURCE_HINTS} empty="No visits in this period yet." />
            <p className="text-body-sm text-fg-muted">
              <AdminText>{"\"Typed the address / direct\" also includes links opened from WhatsApp, SMS and some apps — those apps hide where a visitor came from. Use a QR code or a link from the QR page in your ads so they are counted separately."}</AdminText>
            </p>
          </Panel>
          <Panel title="QR codes scanned" note="Each printed QR code has its own name, so you can see which flyer, banner or billboard works.">
            <RankedBars rows={stats.qrCodes} empty="No QR code scans yet." />
          </Panel>
        </div>

        <Panel title={stats.timelineUnit === "month" ? "Visits per month" : "Visits per day"}>
          <ColumnChart columns={stats.timeline} unit={stats.timelineUnit} />
        </Panel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title="What time they visit" note="Visits by hour of the day, Bangladesh time.">
            <ColumnChart columns={stats.hours.map((visits, h) => ({ key: String(h), label: hourLabel(h), visits }))} unit="hour" />
          </Panel>
          <Panel title="Device">
            <RankedBars rows={stats.devices} empty="No visits in this period yet." />
          </Panel>
          <Panel title="Country">
            <RankedBars rows={stats.countries} empty="No visits in this period yet." />
          </Panel>
          <Panel title="City" note="Approximate — worked out from the internet connection, not GPS.">
            <RankedBars rows={stats.cities} empty="No city information yet (it appears on the live website, not on this computer)." />
          </Panel>
          <Panel title="Most viewed pages">
            <RankedBars rows={stats.pages} empty="No page views yet." />
          </Panel>
          <Panel title="Websites that sent visitors">
            <RankedBars rows={stats.referrers} empty="No visits from other websites yet." />
          </Panel>
        </div>

        <Panel title="Latest visits" note="Newest first. One row per visit.">
          {stats.recent.length === 0 ? (
            <p className="text-body-sm text-fg-muted">No visits in this period yet.</p>
          ) : (
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="text-body-sm w-full min-w-[720px] text-left">
                <thead className="text-fg-subtle text-label uppercase">
                  <tr className="border-border border-b">
                    <th className="py-2 pr-3 font-medium">When</th>
                    <th className="py-2 pr-3 font-medium">From where</th>
                    <th className="py-2 pr-3 font-medium">How they came</th>
                    <th className="py-2 pr-3 font-medium">First page</th>
                    <th className="py-2 pr-3 font-medium">Pages</th>
                    <th className="py-2 font-medium">Device</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recent.map((s) => (
                    <tr key={s.id} className="border-border border-b align-top">
                      <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{formatDhakaTime(s.startedAt)}</td>
                      <td className="py-2 pr-3">{[s.city, s.country].filter(Boolean).join(", ") || "Unknown"}</td>
                      <td className="py-2 pr-3">
                        {SOURCE_LABELS[s.source]}
                        {s.source === "qr" && s.qrCode ? <span className="text-fg-muted"> · {s.qrCode}</span> : null}
                        {s.source !== "qr" && s.referrerHost ? <span className="text-fg-muted"> · {s.referrerHost}</span> : null}
                        {s.campaign ? <span className="text-fg-muted"> · {s.campaign}</span> : null}
                        {s.returning ? <span className="text-fg-muted"> · came back</span> : null}
                      </td>
                      <td className="py-2 pr-3 break-all">{s.landing}</td>
                      <td className="py-2 pr-3 tabular-nums">{s.pages}</td>
                      <td className="py-2">{s.device} · {s.browser}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
