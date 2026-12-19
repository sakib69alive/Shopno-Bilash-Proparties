import type { ReactNode } from "react";
import { formatNumber } from "@/lib/format";
import type { CountRow } from "@/features/visitors/data";

/** Plain-HTML charts for Admin → Visitors: one series each, in the brand accent, with native hover tooltips. */

export function StatTile({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="border-border bg-surface-raised flex flex-col gap-1 rounded-lg border p-4">
      <span className="text-label text-fg-subtle uppercase">{label}</span>
      <span className="text-h2 text-fg tabular-nums">{formatNumber(value)}</span>
      {hint && <span className="text-body-sm text-fg-muted">{hint}</span>}
    </div>
  );
}

export function Panel({ title, note, children, className = "" }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`border-border bg-surface-raised flex flex-col gap-4 rounded-lg border p-4 ${className}`}>
      <div className="flex flex-col gap-1">
        <h2 className="text-label text-fg-subtle uppercase">{title}</h2>
        {note && <p className="text-body-sm text-fg-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export function RankedBars({
  rows,
  empty = "Nothing yet.",
  hints,
}: {
  rows: CountRow[];
  empty?: string;
  hints?: Record<string, string>;
}) {
  const max = Math.max(0, ...rows.map((r) => r.visits));
  const total = rows.reduce((sum, r) => sum + r.visits, 0);
  if (max === 0) return <p className="text-body-sm text-fg-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const percent = total ? Math.round((row.visits / total) * 100) : 0;
        return (
          <li
            key={row.key}
            className="flex flex-col gap-1.5"
            title={`${row.label}: ${row.visits} visit${row.visits === 1 ? "" : "s"} by ${row.people} ${row.people === 1 ? "person" : "people"}${hints?.[row.key] ? ` — ${hints[row.key]}` : ""}`}
          >
            <div className="text-body-sm flex items-baseline justify-between gap-3">
              <span className="text-fg min-w-0 truncate">{row.label}</span>
              <span className="text-fg-muted shrink-0 tabular-nums">
                {formatNumber(row.visits)} · {percent}%
              </span>
            </div>
            <div className="bg-surface h-2 overflow-hidden rounded-full">
              <div className="bg-accent h-full rounded-full" style={{ width: `${row.visits ? Math.max(2, (row.visits / max) * 100) : 0}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Vertical bars on one shared baseline; only the first, last and busiest columns carry a label. */
export function ColumnChart({ columns, unit }: { columns: { key: string; label: string; visits: number }[]; unit: string }) {
  const max = Math.max(0, ...columns.map((c) => c.visits));
  const peak = columns.findIndex((c) => c.visits === max && max > 0);
  const labelled = new Set([0, columns.length - 1, peak]);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`Visits per ${unit}`}>
        {columns.map((c) => (
          <div key={c.key} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${c.label}: ${c.visits} visit${c.visits === 1 ? "" : "s"}`}>
            <div
              className="bg-accent group-hover:bg-accent-strong w-full rounded-t-[4px]"
              style={{ height: c.visits ? `${Math.max(3, (c.visits / (max || 1)) * 100)}%` : "1px", opacity: c.visits ? 1 : 0.25 }}
            />
          </div>
        ))}
      </div>
      <div className="border-border text-fg-muted flex gap-[2px] border-t pt-1 text-[11px] tabular-nums">
        {columns.map((c, i) => (
          <div key={c.key} className="relative min-w-0 flex-1">
            {labelled.has(i) && (
              <span className={`absolute top-0 whitespace-nowrap ${i === 0 ? "left-0" : i === columns.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                {c.label}
                {i === peak && max > 0 ? ` · ${max}` : ""}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="h-3" />
      <details className="text-body-sm">
        <summary className="text-fg-muted cursor-pointer">Show as a table</summary>
        <table className="mt-2 w-full max-w-sm tabular-nums">
          <tbody>
            {columns.map((c) => (
              <tr key={c.key} className="border-border border-b">
                <td className="py-1 pr-4">{c.label}</td>
                <td className="py-1 text-right">{c.visits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
