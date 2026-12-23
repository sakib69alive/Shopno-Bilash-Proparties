"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Copy, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBDT } from "@/lib/format";
import { useUiLanguage } from "@/components/ui/UiLanguage";
import type { BriefingDebtor, BriefingSplit, SimbaBriefing } from "@/features/simba/briefing";

function useL() {
  const { locale } = useUiLanguage();
  return (en: string, bn: string) => (locale === "bn" ? bn : en);
}

const QUICK = [
  { href: "/admin/sales/payments/new", en: "Money received", bn: "টাকা পেলাম" },
  { href: "/admin/finance/expenses/new", en: "Project expense", bn: "প্রকল্প খরচ" },
  { href: "/admin/procurement/purchases/new", en: "Material bought", bn: "মাল কিনলাম" },
  { href: "/admin/finance/books/new", en: "Salary, rent, other", bn: "বেতন, ভাড়া, অন্যান্য" },
];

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
  const L = useL();
  return (
    <div className="border-border bg-surface-raised rounded-xl border p-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body-sm font-semibold">{label}</p>
        <p className="text-body-sm font-semibold tabular-nums">{formatBDT(split.total)}</p>
      </div>
      <dl className="text-caption text-fg-muted mt-1.5 grid grid-cols-3 gap-2">
        <div><dt>{L("Cash", "নগদ")}</dt><dd className="text-fg tabular-nums">{formatBDT(split.cash)}</dd></div>
        <div><dt>{L("Bank / mobile", "ব্যাংক / মোবাইল")}</dt><dd className="text-fg tabular-nums">{formatBDT(split.bank)}</dd></div>
        <div><dt>{L("Not specified", "উল্লেখ নেই")}</dt><dd className="text-fg tabular-nums">{formatBDT(split.other)}</dd></div>
      </dl>
    </div>
  );
}

function Debtor({ d, first }: { d: BriefingDebtor; first: boolean }) {
  const L = useL();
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
            {d.overdue > 0 ? L(`${d.daysLate} days late`, `${d.daysLate} দিন দেরি`) : d.next ? L(`Next: ${formatBDT(d.next.amount)} on ${d.next.dueDate}`, `পরের কিস্তি ${formatBDT(d.next.amount)}, ${d.next.dueDate}`) : L("Balance outstanding", "বাকি আছে")} · {L(`${formatBDT(d.remaining)} left in total`, `মোট বাকি ${formatBDT(d.remaining)}`)}
          </p>
        </div>
        <p className={cn("text-body-sm shrink-0 font-semibold tabular-nums", d.overdue > 0 && "text-error")}>{formatBDT(d.overdue > 0 ? d.overdue : d.next?.amount ?? d.remaining)}</p>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {d.whatsapp ? (
          <a href={d.whatsapp} target="_blank" rel="noopener noreferrer" className="text-caption bg-accent text-accent-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold">
            <MessageCircle aria-hidden className="size-3.5" />
            {L("Remind on WhatsApp", "WhatsApp-এ মনে করান")}
          </a>
        ) : (
          <span className="text-caption text-fg-subtle">{L("No phone number on file", "ফোন নম্বর নেই")}</span>
        )}
        <button type="button" onClick={copy} className="text-caption border-border text-fg inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold">
          {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
          {copied ? L("Copied", "কপি হয়েছে") : L("Copy message", "বার্তা কপি")}
        </button>
        <Link href={d.href} className="text-caption text-accent ml-auto inline-flex items-center gap-1 font-semibold">
          {L("Open", "খুলুন")} <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
    </li>
  );
}

/** The first thing Simba shows: what is due, where the money is, what was spent, and who to remind first. */
export function SimbaBriefingView({ briefing, loading }: { briefing?: SimbaBriefing | null; loading: boolean }) {
  const L = useL();
  if (loading) return <p className="text-body-sm text-fg-muted">{L("Checking the books…", "হিসাব দেখছি…")}</p>;
  if (!briefing) return <p className="text-body-sm text-fg-muted">{L("The money summary is only shown to roles that can see Finance.", "টাকার সারাংশ শুধু যাদের হিসাব দেখার অনুমতি আছে তারা দেখতে পান।")}</p>;
  const { due, received, spent, held } = briefing;
  return (
    <div className="flex flex-col gap-5">
      {briefing.project && (
        <p className="text-body-sm text-fg-muted">
          {L("Only", "শুধু")} <b className="text-fg">{briefing.project.name}</b> — {L("every figure below is for this project alone.", "নিচের সব অঙ্ক কেবল এই প্রকল্পের।")}
        </p>
      )}
      <div className="bg-accent text-accent-foreground rounded-2xl p-4">
        <p className="text-caption tracking-wide uppercase opacity-80">{L("Do this first", "আগে এটা করুন")}</p>
        <p className="mt-1 text-[1.05rem] leading-snug font-semibold">{L(briefing.headline, briefing.headlineBn)}</p>
      </div>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">{L("Write something down", "কিছু লিখবেন?")}</p>
        <div className="grid grid-cols-2 gap-2">
          {QUICK.map((q) => (
            <Link key={q.href} href={q.href} className="border-border-strong text-fg text-body-sm hover:bg-surface rounded-xl border px-3 py-2.5 text-center font-semibold">+ {L(q.en, q.bn)}</Link>
          ))}
        </div>
      </section>

      {!!briefing.books?.missing.length && (
        <div role="alert" className="border-error bg-error-soft text-error rounded-xl border p-3">
          <p className="text-body-sm font-semibold">{L("Booking money missing from the books", "Booking-এর টাকা খাতায় আসেনি")}</p>
          <ul className="text-caption mt-1">
            {briefing.books.missing.map((m) => (
              <li key={m.customerId + m.amount}><Link href={`/admin/customers/${m.customerId}`} className="underline">{m.name}</Link>: {formatBDT(m.amount)}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">{L("Where the money is", "টাকা কোথায় আছে")}</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label={L("Cash with you", "হাতে নগদ")} value={formatBDT(held.cash)} tone={held.cash < 0 ? "bad" : undefined} />
          <Stat label={L("In the bank", "ব্যাংক ও মোবাইলে")} value={formatBDT(held.bank)} tone={held.bank < 0 ? "bad" : undefined} />
          {briefing.books && <Stat label={briefing.books.profit >= 0 ? L("Profit so far", "এ পর্যন্ত লাভ") : L("Loss so far", "এ পর্যন্ত ক্ষতি")} value={formatBDT(Math.abs(briefing.books.profit))} tone={briefing.books.profit >= 0 ? "good" : "bad"} />}
          <Stat label={L("Owed to suppliers", "সরবরাহকারী পাবে")} value={formatBDT(spent.owedToSuppliers)} />
        </div>
        {briefing.books && (
          <Link href="/admin/finance/books" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">{L("Open the accounting books", "হিসাবের খাতা খুলুন")} <ArrowRight aria-hidden className="size-4" /></Link>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">{L("Still to collect from clients", "গ্রাহকদের কাছে পাওনা")}</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label={L("Total still due", "মোট পাওনা")} value={formatBDT(due.total)} sub={L(`${due.percentPaid}% of ${formatBDT(due.sold)} sold is paid`, `${formatBDT(due.sold)} বিক্রয়ের ${due.percentPaid}% পাওয়া গেছে`)} />
          <Stat label={L("Overdue now", "এখন বকেয়া")} value={formatBDT(due.overdue)} tone={due.overdue > 0 ? "bad" : "good"} sub={due.overdue > 0 ? L(`${due.overdueClients} client${due.overdueClients === 1 ? "" : "s"}`, `${due.overdueClients} জন গ্রাহক`) : L("Nobody is late", "কেউ দেরি করেনি")} />
        </div>
        {due.dueSoon > 0 && <p className="text-caption text-fg-muted">{L(`${formatBDT(due.dueSoon)} more falls due within 7 days.`, `৭ দিনের মধ্যে আরও ${formatBDT(due.dueSoon)} দেওয়ার সময় হবে।`)}</p>}
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">{L("Who to remind", "কাকে মনে করাবেন")}</p>
        {briefing.debtors.length === 0 ? (
          <p className="text-body-sm text-fg-muted">{L("Nobody owes anything right now.", "এখন কারও কাছে পাওনা নেই।")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {briefing.debtors.map((d, i) => (
              <Debtor key={d.customerId} d={d} first={i === 0} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <p className="text-label text-fg-subtle uppercase">{L("Money in and out", "টাকা আসা ও যাওয়া")}</p>
        <SplitLine label={L("Collected from clients", "গ্রাহকদের থেকে পাওয়া")} split={received} />
        <SplitLine label={L("Spent so far", "এ পর্যন্ত খরচ")} split={spent} />
        <p className="text-caption text-fg-subtle">{L(`This month: ${formatBDT(received.thisMonth)} in, ${formatBDT(spent.thisMonth)} out.`, `এই মাসে: এসেছে ${formatBDT(received.thisMonth)}, গেছে ${formatBDT(spent.thisMonth)}।`)}</p>
      </section>

      {briefing.projects.length > 1 && (
        <section className="flex flex-col gap-2">
          <p className="text-label text-fg-subtle uppercase">{L("By project", "প্রকল্প অনুযায়ী")}</p>
          <ul className="flex flex-col gap-1.5">
            {briefing.projects.map((p) => (
              <li key={p.id} className="border-border bg-surface-raised rounded-xl border px-3 py-2">
                <p className="text-body-sm font-medium">{p.name}</p>
                <p className="text-caption text-fg-muted">{L("Due", "পাওনা")} {formatBDT(p.due)}{p.overdue > 0 ? ` (${L("overdue", "বকেয়া")} ${formatBDT(p.overdue)})` : ""} · {L("in", "এসেছে")} {formatBDT(p.received)} · {L("out", "গেছে")} {formatBDT(p.spent)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-4">
        <Link href={briefing.project ? `/admin/daily?project=${encodeURIComponent(briefing.project.id)}` : "/admin/daily"} className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">{L("Write today's khata", "আজকের খাতা লিখুন")} <ArrowRight aria-hidden className="size-4" /></Link>
        <Link href="/admin/clients" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">{L("Clients overview", "ক্লায়েন্টদের এক নজরে")} <ArrowRight aria-hidden className="size-4" /></Link>
        <Link href="/admin/sales/installments" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">{L("All installments", "সব কিস্তি")} <ArrowRight aria-hidden className="size-4" /></Link>
        <Link href="/admin/money-page" className="text-body-sm text-accent inline-flex items-center gap-1.5 font-semibold">{L("Money hub", "আর্থিক ড্যাশবোর্ড")} <ArrowRight aria-hidden className="size-4" /></Link>
      </div>
    </div>
  );
}
