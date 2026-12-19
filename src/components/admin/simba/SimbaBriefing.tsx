"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Copy, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBDT } from "@/lib/format";
import type { BriefingDebtor, BriefingSplit, SimbaBriefing } from "@/features/simba/briefing";

function Stat({ label, value, tone, sub }: { label: string; value: string; tone?: "bad" | "good"; sub?: string }) {
  return (
    <div className="border-border bg-surface-raised rounded-xl border p-3">
      <p className="text-caption text-fg-subtle">{label}</p>
      <p className={cn("text-h5 mt-0.5 font-semibold tabular-nums", tone === "bad" && "text-error", tone === "good" && "text-accent-strong")}>{value}</p>
      {sub && <p className="text-caption text-fg-subtle mt-0.5">{sub}</p>}
    </div>
  );
}

function SplitLine({ label, split }: { label: string; split: BriefingSplit }) {
  return (
    <div className="border-border bg-surface-raised rounded-xl border p-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body-sm font-semibold">{label}</p>
        <p className="text-body-sm font-semibold tabular-nums">{formatBDT(split.total)}</p>
      </div>
      <dl className="text-caption text-fg-muted mt-1.5 grid grid-cols-3 gap-2">
        <div><dt>Cash</dt><dd className="text-fg tabular-nums">{formatBDT(split.cash)}</dd></div>
        <div><dt>Bank / mobile</dt><dd className="text-fg tabular-nums">{formatBDT(split.bank)}</dd></div>
        <div><dt>Not specified</dt><dd className="text-fg tabular-nums">{formatBDT(split.other)}</dd></div>
      </dl>
    </div>
  );
}

function Debtor({ d, first }: { d: BriefingDebtor; first: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(d.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      /* the WhatsApp button still works */
    }
  }
  return (
    <li className={cn("border-border bg-surface-raised rounded-xl border p-3", first && d.overdue > 0 && "border-error")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-body-sm truncate font-semibold">{d.name}{d.unitLabels.length ? <span className="text-fg-subtle font-normal"> · {d.unitLabels.join(", ")}</span> : null}</p>
          <p className="text-caption text-fg-muted mt-0.5">
            {d.overdue > 0 ? `${d.daysLate} days late` : d.next ? `Next: ${formatBDT(d.next.amount)} on ${d.next.dueDate}` : "Balance outstanding"} · {formatBDT(d.remaining)} left in total
          </p>
        </div>
        <p className={cn("text-body-sm shrink-0 font-semibold tabular-nums", d.overdue > 0 && "text-error")}>{formatBDT(d.overdue > 0 ? d.overdue : d.next?.amount ?? d.remaining)}</p>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {d.whatsapp ? (
          <a href={d.whatsapp} target="_blank" rel="noopener noreferrer" className="text-caption bg-accent text-accent-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold">
            <MessageCircle aria-hidden className="size-3.5" />
            Remind on WhatsApp
          </a>
        ) : (
          <span className="text-caption text-fg-subtle">No phone number on file</span>
        )}
        <button type="button" onClick={copy} className="text-caption border-border text-fg inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold">
          {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
          {copied ? "Copied" : "Copy message"}
        </button>
        <Link href={d.href} className="text-caption text-accent ml-auto inline-flex items-center gap-1 font-semibold">
          Open <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
    </li>
  );
}

/** The first thing Simba shows: what is due, where the money is, what was spent, and who to remind first. */
export function SimbaBriefingView({ briefing, loading }: { briefing?: SimbaBriefing | null; loading: boolean }) {
  if (loading) return <p className="text-body-sm text-fg-muted">Checking the books…</p>;
  if (!briefing) return <p className="text-body-sm text-fg-muted">The money summary is only shown to roles that can see Finance.</p>;
  const { due, received, spent, held } = briefing;
  return (
    <div className="flex flex-col gap-5">
      {briefing.project && (
        <p className="text-body-sm text-fg-muted">
          Only <b className="text-fg">{briefing.project.name}</b> — every figure below is for this project alone.
        </p>
      )}
      <div className="bg-accent text-accent-foreground rounded-2xl p-4">
        <p className="text-caption tracking-wide uppercase opacity-80">Do this first</p>
        <p className="mt-1 text-[1.05rem] leading-snug font-semibold">{briefing.headline}</p>
      </div>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">Still to collect from clients</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Total still due" value={formatBDT(due.total)} sub={`${due.percentPaid}% of ${formatBDT(due.sold)} sold is paid`} />
          <Stat label="Overdue now" value={formatBDT(due.overdue)} tone={due.overdue > 0 ? "bad" : "good"} sub={due.overdue > 0 ? `${due.overdueClients} client${due.overdueClients === 1 ? "" : "s"}` : "Nobody is late"} />
        </div>
        {due.dueSoon > 0 && <p className="text-caption text-fg-muted">{formatBDT(due.dueSoon)} more falls due within 7 days.</p>}
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">Where the money is</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Cash with you" value={formatBDT(held.cash)} tone={held.cash < 0 ? "bad" : undefined} sub="cash received − cash paid out" />
          <Stat label="In the bank" value={formatBDT(held.bank)} tone={held.bank < 0 ? "bad" : undefined} sub="bank/mobile received − paid out" />
        </div>
        <SplitLine label="Collected from clients" split={received} />
        <SplitLine label="Spent so far" split={spent} />
        <p className="text-caption text-fg-subtle">
          This month: {formatBDT(received.thisMonth)} in, {formatBDT(spent.thisMonth)} out.
          {spent.owedToSuppliers > 0 ? ` Up to ${formatBDT(spent.owedToSuppliers)} still owed to suppliers.` : ""} Worked out from recorded entries only: money with no cash/bank method counts under “Not specified”.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">Who to remind</p>
        {briefing.debtors.length === 0 ? (
          <p className="text-body-sm text-fg-muted">Nobody owes anything right now.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {briefing.debtors.map((d, i) => (
              <Debtor key={d.customerId} d={d} first={i === 0} />
            ))}
          </ul>
        )}
      </section>

      {briefing.projects.length > 1 && (
        <section className="flex flex-col gap-2">
          <p className="text-label text-fg-subtle uppercase">By project</p>
          <ul className="flex flex-col gap-1.5">
            {briefing.projects.map((p) => (
              <li key={p.id} className="border-border bg-surface-raised rounded-xl border px-3 py-2">
                <p className="text-body-sm font-medium">{p.name}</p>
                <p className="text-caption text-fg-muted">Due {formatBDT(p.due)}{p.overdue > 0 ? ` (${formatBDT(p.overdue)} overdue)` : ""} · in {formatBDT(p.received)} · out {formatBDT(p.spent)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-4">
        <Link href={briefing.project ? `/admin/daily?project=${encodeURIComponent(briefing.project.id)}` : "/admin/daily"} className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">Write today&apos;s khata <ArrowRight aria-hidden className="size-4" /></Link>
        <Link href="/admin/clients" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">Clients overview <ArrowRight aria-hidden className="size-4" /></Link>
        <Link href="/admin/sales/installments" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">All installments <ArrowRight aria-hidden className="size-4" /></Link>
        <Link href="/admin/money-page" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">Money hub <ArrowRight aria-hidden className="size-4" /></Link>
      </div>
    </div>
  );
}
