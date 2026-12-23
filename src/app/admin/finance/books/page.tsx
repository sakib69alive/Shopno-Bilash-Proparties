import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ReportSheet } from "@/components/admin/accounting/Letterhead";
import { AutoPrint, PrintButton, T } from "@/components/admin/accounting/T";
import * as R from "@/components/admin/accounting/Reports";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { loadLetterhead } from "@/features/statements/builders";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import { verificationCode } from "@/features/accounting/code";
import { loadBooks } from "@/features/accounting/data";
import { buildJournal, chartOfAccounts, statements, unrecordedBookings, } from "@/features/accounting/engine";
import type { Label } from "@/features/accounting/chart";
import { paidAtPurchase } from "@/lib/purchasePaid";
import { formatBDT } from "@/lib/format";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getVisibleProjectIds } from "@/lib/projectScope";

type View = { label: Label; about: Label; report?: (p: R.ReportProps) => React.ReactNode; asAt?: boolean; more?: boolean };

/** The first six follow the order a commerce class teaches; the rest sit behind "More". */
const VIEWS: Record<string, View> = {
  journal: { label: { en: "Journal", bn: "জাবেদা" }, about: { en: "Every transaction is written here first, by date.", bn: "প্রতিটা লেনদেন প্রথমে তারিখ অনুযায়ী এখানে লেখা হয়।" }, report: R.Journal },
  ledger: { label: { en: "Ledger", bn: "খতিয়ান" }, about: { en: "The journal sorted account by account: what is left in each.", bn: "জাবেদার লেনদেন হিসাব অনুযায়ী আলাদা করা: কোন হিসাবে কত আছে।" }, report: R.Ledger },
  trial: { label: { en: "Trial balance", bn: "রেওয়ামিল" }, about: { en: "Checks that total debit equals total credit.", bn: "মোট ডেবিট আর মোট ক্রেডিট মিলছে কিনা দেখে।" }, report: R.TrialBalance, asAt: true },
  income: { label: { en: "Income statement", bn: "আয় বিবরণী" }, about: { en: "Did we make a profit or a loss?", bn: "লাভ হলো না ক্ষতি?" }, report: R.IncomeStatement },
  position: { label: { en: "Financial position", bn: "আর্থিক অবস্থা" }, about: { en: "What the company owns and what it owes.", bn: "কোম্পানির কী আছে আর কত দেনা?" }, report: R.Position, asAt: true },
  cashbook: { label: { en: "Cash book", bn: "নগদান বই" }, about: { en: "Money in on the left, money out on the right.", bn: "বাঁয়ে টাকা আসা, ডানে টাকা যাওয়া।" }, report: R.CashBook },
  cashflow: { label: { en: "Cash flow statement", bn: "নগদ প্রবাহ বিবরণী" }, about: { en: "Where cash came from and where it went.", bn: "নগদ টাকা কোথা থেকে এলো, কোথায় গেল।" }, report: R.CashFlow, more: true },
  equity: { label: { en: "Owner's equity", bn: "মালিকানা স্বত্ব বিবরণী" }, about: { en: "How the owner's share changed.", bn: "মালিকের অংশ কীভাবে বাড়ল বা কমল।" }, report: R.EquityStatement, more: true },
  equation: { label: { en: "A = L + OE", bn: "হিসাব সমীকরণ (A = L + OE)" }, about: { en: "How each transaction moves the equation.", bn: "প্রতিটা লেনদেনে সমীকরণ কীভাবে বদলায়।" }, report: R.Equation, asAt: true, more: true },
  purchases: { label: { en: "Material purchases", bn: "মাল কেনার হিসাব" }, about: { en: "What was bought, from whom, at what rate, and what is still owed.", bn: "কী মাল, কার কাছ থেকে, কত দরে কেনা হলো আর কত বাকি।" }, more: true },
  suppliers: { label: { en: "Supplier ledger", bn: "সরবরাহকারীর খতিয়ান" }, about: { en: "How much is owed to each supplier.", bn: "কোন সরবরাহকারী কত টাকা পাবে।" }, more: true },
  vouchers: { label: { en: "Vouchers", bn: "ভাউচার তালিকা" }, about: { en: "The entries you added by hand.", bn: "আপনার হাতে যোগ করা লেনদেনগুলো।" }, more: true },
};

const MAIN = Object.keys(VIEWS).filter((k) => !VIEWS[k].more);
const bnNumber = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

interface Search {
  view?: string;
  from?: string;
  to?: string;
  account?: string;
  /** "t" shows the ledger in its two-sided form. */
  form?: string;
  /** "1" lists every transaction on the income and cash flow statements. */
  detail?: string;
  /** "1" opens the print dialog as soon as the page is ready. */
  print?: string;
}

const day = /^\d{4}-\d{2}-\d{2}$/;

/** Quick periods. The Bangladesh financial year runs 1 July to 30 June. */
function presets(today: string): { label: Label; from: string; to: string }[] {
  const d = new Date(`${today}T00:00:00Z`);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  const weekStart = new Date(d);
  weekStart.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 1) % 7)); // Saturday
  const fyYear = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return [
    { label: { en: "Today", bn: "আজ" }, from: today, to: today },
    { label: { en: "This week", bn: "এই সপ্তাহ" }, from: iso(weekStart), to: today },
    { label: { en: "This month", bn: "এই মাস" }, from: `${today.slice(0, 7)}-01`, to: today },
    { label: { en: "This financial year", bn: "চলতি অর্থবছর" }, from: `${fyYear}-07-01`, to: today },
    { label: { en: "All time", bn: "শুরু থেকে" }, from: "", to: "" },
  ];
}

/** The tab title is also the file name the browser offers when saving the PDF. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }) {
  const { view } = await searchParams;
  return { title: (view && Object.hasOwn(VIEWS, view) ? VIEWS[view] : VIEWS.journal).label.en };
}

export default async function AccountingBooksPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await getCurrentUser();
  // The books are company-wide, so someone limited to certain projects cannot see them.
  if (!user || !hasPermission(user.role, "finance.view") || getVisibleProjectIds(user) !== "all") {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view the accounting books." />
      </div>
    );
  }

  const q = await searchParams;
  const view = q.view && Object.hasOwn(VIEWS, q.view) ? q.view : "journal";
  const from = q.from && day.test(q.from) ? q.from : "";
  const to = q.to && day.test(q.to) ? q.to : "";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
  const href = (change: Partial<Search>) => {
    const params = new URLSearchParams(Object.entries({ view, from, to, form: q.form === "t" ? "t" : "", detail: q.detail === "1" ? "1" : "", ...change }).filter(([, v]) => v) as [string, string][]);
    return `/admin/finance/books?${params}`;
  };

  let src;
  try {
    src = await loadBooks();
  } catch {
    return (
      <div className="p-4 sm:p-6">
        <ErrorState description="The books couldn't be loaded. Please try again." />
      </div>
    );
  }
  const accounts = chartOfAccounts(src.accounts);
  const [letterhead, settings] = await Promise.all([loadLetterhead(), companySettingsRepository.findById(COMPANY_SETTINGS_ID)]);
  // Many companies only fill in the WhatsApp number.
  const company = { ...letterhead, phone: letterhead.phone || settings?.whatsapp };
  const data = statements(buildJournal(src, "simple"), accounts, from, to);
  const current = VIEWS[view];
  const missing = unrecordedBookings(src);
  const Report = current.report;

  const suppliers: R.SupplierRow[] = [];
  if (view === "suppliers") {
    const byVendor = new Map<string, R.SupplierRow["lines"]>();
    const add = (vendor: string, line: R.SupplierRow["lines"][number]) => byVendor.set(vendor, [...(byVendor.get(vendor) ?? []), line]);
    const live = src.vouchers.filter((v) => !v.cancelled && v.purchaseId);
    const paidByVoucher = new Set(live.map((v) => v.purchaseId));
    for (const p of src.purchases.filter((x) => x.status !== "cancelled")) {
      const date = (p.purchaseDate ?? p.createdAt).slice(0, 10);
      const amount = Math.round(p.total.amount * 100);
      const paid = Math.round(paidAtPurchase(p, paidByVoucher.has(p.id)) * 100);
      const ref = p.invoiceNumber ? ` (${p.invoiceNumber})` : "";
      add(p.vendorId, { date, text: paid >= amount ? { en: `Bought and paid${ref}`, bn: `নগদে ক্রয়${ref}` } : paid ? { en: `Bought, part paid${ref}`, bn: `আংশিক পরিশোধে ক্রয়${ref}` } : { en: `Bought on credit${ref}`, bn: `বাকিতে ক্রয়${ref}` }, bought: amount, paid });
      for (const v of live.filter((x) => x.purchaseId === p.id)) add(p.vendorId, { date: v.date, text: { en: `Paid — ${v.number}`, bn: `পরিশোধ — ${v.number}` }, bought: 0, paid: Math.round(v.amount.amount * 100) });
    }
    for (const [id, lines] of byVendor) suppliers.push({ id, name: src.vendorNames.get(id) ?? "?", lines: lines.sort((a, b) => a.date.localeCompare(b.date)) });
    // A supplier ledger runs from the start; the period only chooses which suppliers had activity in it.
    suppliers.splice(0, suppliers.length, ...suppliers.map((s) => ({ ...s, lines: s.lines.filter((l) => !to || l.date <= to) })).filter((s) => s.lines.some((l) => !from || l.date >= from)));
  }

  const purchases: R.PurchaseRow[] = [];
  if (view === "purchases") {
    const vouchers = src.vouchers.filter((v) => !v.cancelled && v.purchaseId && (!to || v.date <= to));
    const settled = new Set(src.vouchers.filter((v) => !v.cancelled && v.purchaseId).map((v) => v.purchaseId));
    for (const p of src.purchases) {
      const date = (p.purchaseDate ?? p.createdAt).slice(0, 10);
      if (p.status === "cancelled" || (from && date < from) || (to && date > to)) continue;
      const paid = paidAtPurchase(p, settled.has(p.id)) + vouchers.filter((v) => v.purchaseId === p.id).reduce((s, v) => s + v.amount.amount, 0);
      purchases.push({
        id: p.id,
        date,
        supplier: src.vendorNames.get(p.vendorId) ?? "?",
        material: (p.materialId && src.materialNames.get(p.materialId)) || "—",
        quantity: p.quantity ? `${p.quantity.toLocaleString("en-IN")} ${p.unit ?? ""}` : "—",
        rate: p.unitPrice ? Math.round(p.unitPrice.amount * 100) : null,
        total: Math.round(p.total.amount * 100),
        paid: Math.round(paid * 100),
      });
    }
    purchases.sort((a, b) => a.date.localeCompare(b.date));
  }

  const chip = (on: boolean) => `rounded-md px-3 py-2 text-base font-medium whitespace-nowrap transition-colors ${on ? "bg-fg text-bg shadow-sm" : "text-fg-muted hover:text-fg"}`;
  const group = "border-border bg-surface flex items-center gap-1 rounded-lg border p-1";
  const period = current.asAt ? null : from || <T en="Start" bn="শুরু" />;

  return (
    <>
      <AdminPageHeader
        title={<T en="Accounting books" bn="হিসাবের খাতা" />}
        description={<T en="Journal, ledger, cash book and financial statements, made automatically from your records." bn="আপনার লেনদেন থেকে নিজে নিজে তৈরি জাবেদা, খতিয়ান, নগদান বই ও আর্থিক বিবরণী।" />}
        primaryAction={
          hasPermission(user.role, "finance.manage") ? (
            <Link href="/admin/finance/books/new" className="bg-accent text-accent-foreground flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold print:hidden">
              <Plus aria-hidden className="size-4" />
              <T en="New voucher" bn="নতুন ভাউচার" />
            </Link>
          ) : undefined
        }
      />

      {/* The report list sits on top, not beside the sheet, so the tables get the whole width. */}
      <div className="flex flex-col gap-5 p-6">
          <nav aria-label="Reports" className="border-border bg-surface-raised flex flex-wrap items-start gap-1.5 rounded-xl border p-2 print:hidden">
            {MAIN.map((key, i) => (
              <Link key={key} href={href({ view: key, account: "" })} aria-current={key === view ? "page" : undefined} className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-base font-medium whitespace-nowrap transition-colors ${key === view ? "bg-accent text-accent-foreground" : "text-fg-muted hover:bg-surface hover:text-fg"}`}>
                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-sm font-semibold ${key === view ? "bg-bg text-fg" : "bg-surface text-fg-subtle"}`}><T en={String(i + 1)} bn={bnNumber(i + 1)} /></span>
                <T {...VIEWS[key].label} />
              </Link>
            ))}
            <details key={view} open={current.more} className="ml-auto">
              <summary className="text-fg-muted hover:text-fg cursor-pointer rounded-lg px-4 py-2.5 text-right text-base font-medium select-none"><T en="More" bn="আরও" /></summary>
              <div className="flex flex-wrap justify-end gap-1.5 pt-1">
                {Object.entries(VIEWS).filter(([, v]) => v.more).map(([key, v]) => (
                  <Link key={key} href={href({ view: key, account: "" })} aria-current={key === view ? "page" : undefined} className={`rounded-lg px-4 py-2.5 text-base font-medium whitespace-nowrap transition-colors ${key === view ? "bg-accent text-accent-foreground" : "text-fg-muted hover:bg-surface hover:text-fg"}`}>
                    <T {...v.label} />
                  </Link>
                ))}
              </div>
            </details>
          </nav>

          <p className="text-fg text-lg print:hidden"><T {...current.about} /></p>

          {missing.length > 0 && (
            <div role="alert" className="border-error bg-error-soft text-error rounded-xl border px-4 py-3 text-base print:hidden">
              <p className="font-semibold"><T en="Booking money missing from the books" bn="Booking-এর টাকা খাতায় আসেনি" /></p>
              <ul className="mt-1">
                {missing.map((m) => (
                  <li key={`${m.customerId}${m.missing}`}>
                    <Link href={`/admin/customers/${m.customerId}`} className="underline underline-offset-2">{m.name}</Link>: {formatBDT(m.missing)}
                  </li>
                ))}
              </ul>
              <Link href="/admin/sales/payments/new" className="mt-1 inline-block font-semibold underline underline-offset-2"><T en="If the money was received, record the payment" bn="টাকা পেয়ে থাকলে পেমেন্ট লিখুন" /></Link>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <div className={group}>
              {presets(today).map((p) => (
                <Link key={p.label.en} href={href({ from: p.from, to: p.to })} className={chip(p.from === from && p.to === to)}><T {...p.label} /></Link>
              ))}
            </div>
            <form action="/admin/finance/books" className={`${group} text-sm`}>
              <input type="hidden" name="view" value={view} />
                <input type="date" name="from" defaultValue={from} aria-label="From" className="bg-surface-raised h-8 rounded-md px-2" />
              <span className="text-fg-subtle">→</span>
              <input type="date" name="to" defaultValue={to} aria-label="To" className="bg-surface-raised h-8 rounded-md px-2" />
              <button type="submit" className="text-accent h-8 px-3 font-semibold"><T en="Show" bn="দেখুন" /></button>
            </form>
            <span className="ml-auto"><PrintButton /></span>
          </div>

          <ReportSheet
            company={company}
            printedOn={today}
            code={verificationCode([view, from, to || today, q.account ?? "", q.detail ?? "", data.period.map((e) => [e.date, e.debit, e.credit, e.amount]), purchases.map((p) => [p.date, p.total, p.paid])])}
            title={<T {...current.label} />}
            period={current.asAt ? <><T en="As at" bn="তারিখ:" /> {to || today}</> : ["ledger", "journal", "cashbook", "purchases", "suppliers"].includes(view) ? <>{period} → {to || today}</> : <><T en="For the period ended" bn="সমাপ্ত সময়ের জন্য:" /> {to || today}{from && <> (<T en="from" bn="শুরু" /> {from})</>}</>}
          >
              {Report && <Report data={data} accounts={accounts} accountId={q.account} tForm={q.form === "t"} summary={q.detail !== "1"} summaryHref={(x) => href({ detail: x ? "" : "1" })} hrefFor={(account) => href({ view: "ledger", account })} formatHref={(t) => href({ form: t ? "t" : "", account: q.account })} />}
              {view === "suppliers" && <R.Suppliers rows={suppliers} />}
              {view === "purchases" && <R.Purchases rows={purchases} />}
              {view === "vouchers" && (
                <R.VoucherList
                  accounts={accounts}
                  hrefFor={(account) => href({ view: "ledger", account })}
                  vouchers={src.vouchers.filter((v) => (!from || v.date >= from) && (!to || v.date <= to)).sort((x, y) => y.date.localeCompare(x.date) || y.number.localeCompare(x.number))}
                />
              )}
          </ReportSheet>

        {q.print === "1" && <AutoPrint cleanHref={href({ account: q.account })} />}

        <nav className="flex justify-between gap-3 text-sm font-semibold print:!hidden">
          {[-1, 1].map((step) => {
            const key = MAIN.includes(view) ? MAIN[MAIN.indexOf(view) + step] : undefined;
            return key ? (
              <Link key={step} href={href({ view: key, account: "" })} className={`border-border-strong rounded-full border px-4 py-2.5 ${step === 1 ? "ml-auto" : ""}`}>
                {step === -1 && "← "}
                <T {...VIEWS[key].label} />
                {step === 1 && " →"}
              </Link>
            ) : null;
          })}
        </nav>
      </div>
    </>
  );
}
