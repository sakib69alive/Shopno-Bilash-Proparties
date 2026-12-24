import Link from "next/link";
import { CheckCircle2, AlertTriangle, XCircle, MinusCircle } from "lucide-react";
import { AdminText } from "@/components/admin/AdminLanguage";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { SpeedFixes } from "@/components/admin/visitors/SpeedFixes";
import { Panel } from "@/components/admin/visitors/VisitorCharts";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { formatMetric, getSpeedReport, rate, SPEED_METRICS, type SpeedGroup, type SpeedMetricKey, type SpeedRating } from "@/features/visitors/speed";

export const dynamic = "force-dynamic";

const RANGES = [7, 30, 90];

const RATING: Record<SpeedRating, { label: string; icon: typeof CheckCircle2; className: string }> = {
  good: { label: "Fast", icon: CheckCircle2, className: "text-success bg-success-soft" },
  "needs-work": { label: "Needs work", icon: AlertTriangle, className: "text-warning bg-warning-soft" },
  poor: { label: "Slow", icon: XCircle, className: "text-error bg-error-soft" },
  none: { label: "No data yet", icon: MinusCircle, className: "text-fg-muted bg-surface" },
};

function Badge({ rating }: { rating: SpeedRating }) {
  const { label, icon: Icon, className } = RATING[rating];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}

function GroupTable({ groups, first }: { groups: SpeedGroup[]; first: string }) {
  if (!groups.length) return <p className="text-body-sm text-fg-muted">No measurements yet.</p>;
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="text-body-sm w-full min-w-[560px] text-left">
        <thead className="text-fg-subtle text-label uppercase">
          <tr className="border-border border-b">
            <th className="py-2 pr-3 font-medium">{first}</th>
            <th className="py-2 pr-3 font-medium">Visits</th>
            {SPEED_METRICS.slice(0, 3).map((m) => (
              <th key={m.key} className="py-2 pr-3 font-medium">{m.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.key} className="border-border border-b align-top">
              <td className="py-2 pr-3 break-all">{g.key}</td>
              <td className="py-2 pr-3 tabular-nums">{g.samples}</td>
              {SPEED_METRICS.slice(0, 3).map((m) => (
                <td key={m.key} className="py-2 pr-3">
                  <div className="flex flex-col items-start gap-1">
                    <span className="tabular-nums">{formatMetric(m.key, g.values[m.key])}</span>
                    <Badge rating={rate(m.key, g.values[m.key])} />
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Admin → Website speed: how fast the public website really is on visitors'
 * own phones and networks (not the developer's computer), using the numbers
 * each visitor's browser measured. Fed by `SpeedReporter` → `/api/track/speed`.
 */
export default async function AdminSpeedPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "reports.view")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view website speed." />
      </div>
    );
  }
  const days = RANGES.includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const report = await getSpeedReport(days);
  const phone = report.byDevice.find((g) => g.key === "Phone");
  const headline = phone ?? report.overall;
  const worst = (["LCP", "INP", "CLS"] as const).map((k) => rate(k, headline.values[k]));
  const verdict: SpeedRating = worst.includes("poor") ? "poor" : worst.includes("needs-work") ? "needs-work" : worst.every((r) => r === "none") ? "none" : "good";

  return (
    <>
      <AdminPageHeader
        title={<AdminText>{"Website speed"}</AdminText>}
        breadcrumbs={[{ label: "Visitors", href: "/admin/visitors" }, { label: "Website speed", localize: true }]}
        description={<AdminText>{"How fast the website really is for real visitors, measured by their own phones and internet — not on a developer's computer. Each number is what 3 out of 4 visits were at least as fast as (Google's own standard)."}</AdminText>}
      >
        <nav className="flex flex-wrap gap-2" aria-label="Time range">
          {RANGES.map((d) => (
            <Link
              key={d}
              href={`/admin/visitors/speed?days=${d}`}
              aria-current={d === days ? "page" : undefined}
              className={`min-h-9 rounded-full border px-4 py-1.5 text-sm ${d === days ? "bg-accent text-accent-foreground border-accent" : "border-border text-fg-muted hover:text-fg"}`}
            >
              {d} days
            </Link>
          ))}
        </nav>
      </AdminPageHeader>

      <div className="flex flex-col gap-4 p-4 sm:p-6">
        {report.tableMissing && (
          <p className="border-border bg-surface-raised text-body-sm rounded-lg border p-4">
            <AdminText>{"Speed measuring isn't switched on in the database yet. Run the database update (npx prisma migrate deploy) once, then results start appearing here."}</AdminText>
          </p>
        )}

        <section className="border-border bg-surface-raised flex flex-col gap-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-h4">{phone ? "On phones" : "Overall"}</h2>
            <Badge rating={verdict} />
            <span className="text-body-sm text-fg-muted">{report.total} measured visits in the last {days} days</span>
          </div>
          <p className="text-body-sm text-fg-muted">
            {verdict === "good" && "Real visitors get a fast website. Nothing to do."}
            {verdict === "needs-work" && "Mostly fine, but some visitors wait longer than they should. Check the slowest pages below."}
            {verdict === "poor" && "Real visitors are getting a slow website. Look at the slowest pages and the 'Server answers' number (hosting)."}
            {verdict === "none" && "No measurements yet. They appear once real people visit the live website (your own visits while signed in here are not counted)."}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SPEED_METRICS.map((m) => (
              <div key={m.key} className="border-border flex flex-col gap-1.5 rounded-lg border p-3" title={m.hint}>
                <span className="text-label text-fg-subtle uppercase">{m.label}</span>
                <span className="text-h3 tabular-nums">{formatMetric(m.key, headline.values[m.key])}</span>
                <Badge rating={rate(m.key, headline.values[m.key])} />
                <span className="text-caption text-fg-muted">{m.hint}</span>
              </div>
            ))}
          </div>
          {report.litePercent !== null && (
            <p className="text-body-sm text-fg-muted">
              {report.litePercent}% of visits came from weaker phones or slow internet. For them the website automatically switches off heavy effects (lite mode) so it stays smooth.
            </p>
          )}
        </section>

        <SpeedFixes
          ratings={Object.fromEntries(SPEED_METRICS.map((m) => [m.key, rate(m.key, headline.values[m.key])])) as Record<SpeedMetricKey, SpeedRating>}
          spots={report.spots}
          visits={report.total}
        />

        <Panel title="Slowest pages" note="Pages with at least 3 measured visits, slowest first.">
          <GroupTable groups={report.slowestPages} first="Page" />
        </Panel>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Panel title="Phone vs computer">
            <GroupTable groups={report.byDevice} first="Device" />
          </Panel>
          <Panel title="By internet speed" note="As reported by the visitor's browser (4G, 3G…). Unknown = iPhone/Safari, which doesn't report it.">
            <GroupTable groups={report.byConnection} first="Connection" />
          </Panel>
        </div>
      </div>
    </>
  );
}
