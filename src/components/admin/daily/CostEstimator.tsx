"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { formatBDT } from "@/lib/format";
import type { DeskProject } from "@/features/finance/todayDesk";

interface Row {
  key: number;
  label: string;
  qty: string;
  rate: string;
}

const field = "border-border bg-surface text-fg focus:border-accent h-11 w-full rounded-lg border px-3 text-base outline-none";
const num = (v: string) => (Number.isFinite(Number(v)) && v.trim() !== "" ? Number(v) : 0);

/**
 * "How much will this cost, and what does it mean per person?" — runs entirely in the browser before anything is
 * written down. Nothing here is saved; once the number looks right, one tap carries it to the normal Daily khata form.
 */
export function CostEstimator({ projects, canRecord }: { projects: DeskProject[]; canRecord: boolean }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [rows, setRows] = useState<Row[]>([{ key: 1, label: "", qty: "1", rate: "" }]);
  const project = projects.find((p) => p.id === projectId);

  const total = useMemo(() => rows.reduce((s, r) => s + num(r.qty) * num(r.rate), 0), [rows]);
  const patch = (key: number, p: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const addRow = (label = "", rate = "") => setRows((all) => [...all.filter((r) => r.label || r.rate), { key: Date.now() + all.length, label, qty: "1", rate }]);

  const perOwner = project?.ownerCount ? total / project.ownerCount : 0;
  const perUnit = project?.unitCount ? total / project.unitCount : 0;
  const afterRemaining = project && project.budget > 0 ? project.remaining - total : null;
  const firstLabel = rows.find((r) => r.label)?.label;

  return (
    <section aria-label="Cost estimate" className="border-border bg-surface-raised flex flex-col gap-3 rounded-2xl border p-4">
      <div>
        <h2 className="text-h5 font-semibold">Estimate before spending</h2>
        <p className="text-caption text-fg-muted">Type what you plan to buy or pay. Nothing is saved until you record it.</p>
      </div>

      {projects.length > 1 && (
        <select aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={field}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}

      {project && project.typical.length > 0 && (
        <div>
          <p className="text-caption text-fg-subtle mb-1.5">Usual spend here — tap to add</p>
          <div className="flex flex-wrap gap-1.5">
            {project.typical.map((t) => (
              <button key={t.category} type="button" onClick={() => addRow(t.category, String(t.average))} className="border-border text-body-sm min-h-9 rounded-full border px-3 py-1">
                {t.category} <span className="text-fg-muted">~{formatBDT(t.average)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-2">
            <div className="grid min-w-0 flex-1 grid-cols-[1fr_4.5rem_5.5rem] gap-2">
              <input aria-label="What for" value={r.label} onChange={(e) => patch(r.key, { label: e.target.value })} placeholder="What for" className={field} />
              <input aria-label="Quantity" inputMode="decimal" value={r.qty} onChange={(e) => patch(r.key, { qty: e.target.value })} placeholder="Qty" className={field} />
              <input aria-label="Price each" inputMode="decimal" value={r.rate} onChange={(e) => patch(r.key, { rate: e.target.value })} placeholder="Taka" className={field} />
            </div>
            <button type="button" aria-label="Remove line" onClick={() => setRows((all) => (all.length > 1 ? all.filter((x) => x.key !== r.key) : [{ ...r, label: "", rate: "", qty: "1" }]))} className="text-fg-muted flex size-10 shrink-0 items-center justify-center">
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => addRow()} className="text-accent flex min-h-10 items-center gap-1.5 text-sm font-semibold">
        <Plus aria-hidden className="size-4" /> Add another line
      </button>

      <div className="bg-surface rounded-xl p-3">
        <p className="text-caption text-fg-subtle">This will cost</p>
        <p className="text-h3 font-semibold tabular-nums">{formatBDT(total)}</p>
        {project && total > 0 && (
          <dl className="text-body-sm mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
            {project.ownerCount > 0 && (<><dt className="text-fg-muted">Per owner ({project.ownerCount})</dt><dd className="text-right font-semibold tabular-nums">{formatBDT(perOwner)}</dd></>)}
            {project.unitCount > 0 && (<><dt className="text-fg-muted">Per flat ({project.unitCount})</dt><dd className="text-right font-semibold tabular-nums">{formatBDT(perUnit)}</dd></>)}
            {afterRemaining !== null && (
              <>
                <dt className="text-fg-muted">Budget left after</dt>
                <dd className={`text-right font-semibold tabular-nums ${afterRemaining < 0 ? "text-error" : ""}`}>{afterRemaining < 0 ? `Over by ${formatBDT(-afterRemaining)}` : formatBDT(afterRemaining)}</dd>
              </>
            )}
          </dl>
        )}
      </div>

      {canRecord && project && total > 0 && (
        <Link href={`/admin/daily?mode=expense&project=${project.id}`} className="bg-accent text-accent-foreground flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold">
          Record it in Daily khata{firstLabel ? ` (${firstLabel})` : ""}
        </Link>
      )}
    </section>
  );
}
