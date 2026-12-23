import "server-only";
import { prisma } from "@/lib/db";
import { allocateInstallments } from "@/lib/installmentStatus";
import { summarizeSale } from "@/lib/salePayments";
import { countsTowardActualCost } from "@/lib/transactionStatus";
import { bdWhatsAppNumber } from "@/lib/contactLinks";
import { filterToVisibleProjects, getVisibleProjectIds } from "@/lib/projectScope";
import { paidAtPurchase } from "@/lib/purchasePaid";
import { loadBooks } from "@/features/accounting/data";
import { balances, buildJournal, chartOfAccounts, statements, unrecordedBookings } from "@/features/accounting/engine";
import type { Purchase } from "@/types/procurement";
import type { User } from "@/types/user";
import type { Sale } from "@/types/sales";
import type { CustomerPayment } from "@/types/finance/customer";

/**
 * The first thing Simba shows when it opens: who owes how much, where the money is (cash vs bank), what was spent, and who to remind first.
 * Everything is derived live from real rows at read time (nothing stored), with the same status filters the Finance pages use:
 * cancelled sales are left out, only verified/completed (or unset) expenses and contractor payments count, price adjustments are included.
 */

export interface BriefingDebtor {
  customerId: string;
  name: string;
  phone?: string;
  /** What is overdue right now, in BDT. */
  overdue: number;
  /** Everything still unpaid on all their flats, in BDT. */
  remaining: number;
  /** Days since the oldest unpaid installment fell due (0 when nothing is overdue). */
  daysLate: number;
  /** The next installment not yet fully paid: its due date and what is still owed on it. */
  next?: { dueDate: string; amount: number };
  unitLabels: string[];
  href: string;
  /** A ready-to-send reminder in plain words, and the WhatsApp link that opens it for this client. */
  message: string;
  whatsapp?: string;
}

export interface BriefingSplit {
  cash: number;
  bank: number;
  /** Money with no payment method on record (older entries, supplier purchases). */
  other: number;
  total: number;
}

export interface SimbaBriefing {
  asOf: string;
  /** Set when the figures are for one project only. */
  project?: { id: string; name: string };
  /** Receivable: what clients still have to pay. */
  due: { total: number; overdue: number; overdueClients: number; dueSoon: number; sold: number; paid: number; percentPaid: number };
  /** Money received from clients, by how it came in. */
  received: BriefingSplit & { thisMonth: number };
  /** Money paid out (expenses, contractors, supplier purchases already marked paid). */
  spent: BriefingSplit & { thisMonth: number; owedToSuppliers: number };
  /** received − spent, split the same way. Only as complete as what has been recorded: opening balances are not tracked. */
  held: { cash: number; bank: number; net: number };
  /** From the accounting books, which also count vouchers, capital and loans. Company-wide only. */
  books?: { profit: number; missing: { customerId: string; name: string; amount: number }[] };
  /** The people to chase, most overdue first (at most 8). */
  debtors: BriefingDebtor[];
  projects: { id: string; name: string; due: number; overdue: number; received: number; spent: number }[];
  /** A one-line sentence on the single next thing to do. */
  headline: string;
  headlineBn: string;
}

type Row = Record<string, unknown> & { id: string };

async function rows(model: string): Promise<Row[]> {
  const delegate = (prisma as unknown as Record<string, { findMany: () => Promise<{ id: string; data: unknown }[]> }>)[model];
  if (!delegate) return [];
  try {
    return (await delegate.findMany()).map((r) => ({ ...(r.data as Record<string, unknown>), id: r.id }));
  } catch {
    return [];
  }
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const money = (v: unknown) => num((v as { amount?: unknown } | undefined)?.amount);
const DAY = 86_400_000;
const fmt = (n: number) => "৳" + Math.round(n).toLocaleString("en-IN");

function bucket(method: unknown): "cash" | "bank" | "other" {
  if (method === "cash") return "cash";
  if (typeof method === "string" && method) return "bank"; // bank-transfer, cheque, card, bkash, nagad, rocket, mobile-banking …
  return "other";
}

function emptySplit(): BriefingSplit {
  return { cash: 0, bank: 0, other: 0, total: 0 };
}

function add(split: BriefingSplit, method: unknown, amount: number) {
  split[bucket(method)] += amount;
  split.total += amount;
}

export async function getSimbaBriefing(user: User, projectId?: string, now: Date = new Date()): Promise<SimbaBriefing> {
  const [salesAll, installmentsAll, paymentsAll, customers, units, projects, expensesAll, contractorAll, purchasesAll, adjustmentsAll, accounts] = await Promise.all([
    rows("sale"),
    rows("installment"),
    rows("customerPayment"),
    rows("customer"),
    rows("unit"),
    rows("project"),
    rows("projectExpense"),
    rows("contractorPayment"),
    rows("purchase"),
    rows("financialAdjustment"),
    rows("cashAccount"),
  ]);
  void accounts;

  // When Simba is opened inside a project, every figure is for that project alone.
  const scope = (list: Row[]) =>
    filterToVisibleProjects(user, list.filter((r) => typeof r.projectId === "string" && (!projectId || r.projectId === projectId)) as unknown as (Row & { projectId: string })[]) as Row[];
  const sales = scope(salesAll) as unknown as Sale[];
  const live = sales.filter((s) => s.status !== "cancelled");
  const liveIds = new Set(live.map((s) => s.id));
  const payments = scope(paymentsAll) as unknown as CustomerPayment[];
  const installments = installmentsAll.filter((i) => typeof i.saleId === "string" && liveIds.has(i.saleId as string));

  const customerById = new Map(customers.map((c) => [c.id, c]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  const salesByCustomer = new Map<string, Sale[]>();
  for (const s of sales) salesByCustomer.set(s.customerId, [...(salesByCustomer.get(s.customerId) ?? []), s]);

  // ---------- receivable: per sale, then rolled up per client ----------
  const perClient = new Map<string, BriefingDebtor & { _oldest?: string }>();
  const perProject = new Map<string, { due: number; overdue: number; received: number; spent: number }>();
  const bump = (projectId: string) => {
    let p = perProject.get(projectId);
    if (!p) perProject.set(projectId, (p = { due: 0, overdue: 0, received: 0, spent: 0 }));
    return p;
  };

  let sold = 0;
  let paid = 0;
  let dueTotal = 0;
  let overdueTotal = 0;
  let dueSoon = 0;
  const today = now.toISOString().slice(0, 10);

  for (const sale of live) {
    const summary = summarizeSale(sale, salesByCustomer.get(sale.customerId) ?? [], payments);
    sold += summary.price;
    paid += Math.min(summary.paid, summary.price);
    dueTotal += summary.remaining;
    bump(sale.projectId).due += summary.remaining;

    const own = installments
      .filter((i) => i.saleId === sale.id && typeof i.dueDate === "string")
      .map((i) => ({ id: i.id, amount: money(i.amount), status: String(i.status), paidDate: i.paidDate as string | undefined, dueDate: String(i.dueDate) }));
    const shares = allocateInstallments(own, summary.paid, now);

    let overdue = 0;
    let oldest: string | undefined;
    let next: { dueDate: string; amount: number } | undefined;
    for (const i of own.sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
      const share = shares.get(i.id);
      if (!share || share.remaining <= 0) continue;
      if (share.status === "overdue") {
        overdue += share.remaining;
        if (!oldest || i.dueDate < oldest) oldest = i.dueDate;
      } else {
        if (share.status === "due-soon") dueSoon += share.remaining;
        if (!next) next = { dueDate: i.dueDate, amount: share.remaining };
      }
    }
    overdueTotal += overdue;
    bump(sale.projectId).overdue += overdue;
    if (summary.remaining <= 0) continue;

    const customer = customerById.get(sale.customerId);
    const unit = unitById.get(sale.unitId);
    const label = unit && typeof unit.unitNumber === "string" ? String(unit.unitNumber) : unit && typeof unit.name === "string" ? String(unit.name) : "";
    const entry =
      perClient.get(sale.customerId) ??
      ({
        customerId: sale.customerId,
        name: String(customer?.name ?? "Unknown client"),
        phone: typeof customer?.phone === "string" ? customer.phone : undefined,
        overdue: 0,
        remaining: 0,
        daysLate: 0,
        unitLabels: [],
        href: `/admin/clients`,
        message: "",
      } as BriefingDebtor & { _oldest?: string });
    entry.overdue += overdue;
    entry.remaining += summary.remaining;
    if (label) entry.unitLabels.push(label);
    if (oldest && (!entry._oldest || oldest < entry._oldest)) entry._oldest = oldest;
    if (next && (!entry.next || next.dueDate < entry.next.dueDate)) entry.next = next;
    perClient.set(sale.customerId, entry);
  }

  const debtors = [...perClient.values()]
    .map((d) => {
      const daysLate = d._oldest ? Math.max(0, Math.floor((now.getTime() - new Date(d._oldest + "T23:59:59").getTime()) / DAY)) : 0;
      const first = d.name.split(/\s+/)[0] || d.name;
      const flat = d.unitLabels.length ? ` for ${d.unitLabels.length === 1 ? "flat" : "flats"} ${d.unitLabels.join(", ")}` : "";
      const message =
        d.overdue > 0
          ? `Dear ${first}, a gentle reminder from Shopno Bilash Properties: ${fmt(d.overdue)} is overdue${flat}${daysLate ? ` (${daysLate} days)` : ""}. Please arrange the payment at your earliest convenience. Thank you.`
          : d.next
            ? `Dear ${first}, a friendly reminder from Shopno Bilash Properties: your next payment of ${fmt(d.next.amount)}${flat} is due on ${d.next.dueDate}. Thank you.`
            : `Dear ${first}, a reminder from Shopno Bilash Properties: ${fmt(d.remaining)} is still outstanding${flat}. Thank you.`;
      const number = bdWhatsAppNumber(d.phone);
      return {
        customerId: d.customerId,
        name: d.name,
        phone: d.phone,
        overdue: d.overdue,
        remaining: d.remaining,
        daysLate,
        next: d.next,
        unitLabels: d.unitLabels,
        href: d.href,
        message,
        whatsapp: number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : undefined,
      } satisfies BriefingDebtor;
    })
    // Overdue first (biggest and oldest on top), then whoever is due soonest.
    .sort((a, b) => b.overdue - a.overdue || b.daysLate - a.daysLate || (a.next?.dueDate ?? "9999").localeCompare(b.next?.dueDate ?? "9999"))
    .slice(0, 8);

  // ---------- money in ----------
  const monthKey = today.slice(0, 7);
  const received = { ...emptySplit(), thisMonth: 0 };
  for (const p of payments) {
    const amount = p.amount?.amount ?? 0;
    add(received, p.method, amount);
    if (String(p.date).slice(0, 7) === monthKey) received.thisMonth += amount;
    if (p.projectId) bump(p.projectId).received += amount;
  }

  // ---------- money out ----------
  const adjustmentChange = new Map<string, number>();
  for (const a of scope(adjustmentsAll)) adjustmentChange.set(`${a.targetType}:${a.targetId}`, (adjustmentChange.get(`${a.targetType}:${a.targetId}`) ?? 0) + money(a.amount));

  const spent = { ...emptySplit(), thisMonth: 0, owedToSuppliers: 0 };
  const out = (projectId: string, date: unknown, method: unknown, amount: number) => {
    add(spent, method, amount);
    bump(projectId).spent += amount;
    if (String(date ?? "").slice(0, 7) === monthKey) spent.thisMonth += amount;
  };
  for (const e of scope(expensesAll)) {
    if (!countsTowardActualCost(e.status as never)) continue;
    out(String(e.projectId), e.date, e.paymentMethod, money(e.amount) + (adjustmentChange.get(`expense:${e.id}`) ?? 0));
  }
  for (const c of scope(contractorAll)) {
    if (!countsTowardActualCost(c.status as never)) continue;
    out(String(c.projectId), c.date, c.paymentMethod, money(c.amount) + (adjustmentChange.get(`contractorPayment:${c.id}`) ?? 0));
  }
  const vouchers = (await rows("voucher")).filter((v) => !v.cancelled && typeof v.purchaseId === "string");
  for (const p of scope(purchasesAll)) {
    if (p.status === "cancelled") continue;
    const own = vouchers.filter((v) => v.purchaseId === p.id);
    const atPurchase = paidAtPurchase(p as unknown as Purchase, own.length > 0);
    out(String(p.projectId), p.purchaseDate, p.paymentMethod, atPurchase);
    let settled = 0;
    for (const v of own) {
      out(String(p.projectId), v.date, v.creditAccount === "cash" ? "cash" : "bank-transfer", money(v.amount));
      settled += money(v.amount);
    }
    spent.owedToSuppliers += Math.max(0, money(p.total) - atPurchase - settled);
  }

  let held = {
    cash: received.cash - spent.cash,
    bank: received.bank - spent.bank,
    net: received.total - spent.total,
  };
  // With the whole company in view, show the same cash and bank figures as the accounting books.
  let books: SimbaBriefing["books"];
  if (!projectId && getVisibleProjectIds(user) === "all") {
    const src = await loadBooks();
    const chart = chartOfAccounts(src.accounts);
    const journal = buildJournal(src, "simple");
    const byAccount = balances(journal);
    const sum = (test: (kind: string) => boolean) => chart.reduce((t, a) => (a.money && test(a.money) ? t + (byAccount.get(a.id) ?? 0) : t), 0) / 100;
    const cash = sum((k) => k === "cash");
    const bank = sum((k) => k !== "cash");
    held = { cash, bank, net: cash + bank };
    books = {
      profit: statements(journal, chart, "", "").income.profit / 100,
      missing: unrecordedBookings(src).map((m) => ({ customerId: m.customerId, name: m.name, amount: m.missing })),
    };
  }

  const overdueClients = debtors.filter((d) => d.overdue > 0).length;
  const top = debtors[0];
  const headline = top
    ? top.overdue > 0
      ? `Remind ${top.name} first — ${fmt(top.overdue)} overdue${top.daysLate ? ` for ${top.daysLate} days` : ""}.`
      : top.next
        ? `Nobody is overdue. Next due: ${top.name}, ${fmt(top.next.amount)} on ${top.next.dueDate}.`
        : "Nobody is overdue."
    : live.length === 0
      ? "No sales yet, so nothing is due."
      : "Everything sold is fully paid.";

  const headlineBn = top
    ? top.overdue > 0
      ? `আগে ${top.name}-কে মনে করিয়ে দিন — ${fmt(top.overdue)} বকেয়া${top.daysLate ? `, ${top.daysLate} দিন ধরে` : ""}।`
      : top.next
        ? `কারও বকেয়া নেই। পরের কিস্তি: ${top.name}, ${fmt(top.next.amount)} (${top.next.dueDate})।`
        : "কারও বকেয়া নেই।"
    : live.length === 0
      ? "এখনো কোনো বিক্রয় নেই, তাই কিছু পাওনা নেই।"
      : "বিক্রি হওয়া সব টাকা পাওয়া গেছে।";

  return {
    asOf: now.toISOString(),
    project: projectId ? { id: projectId, name: String(projects.find((p) => p.id === projectId)?.name ?? "This project") } : undefined,
    due: { total: dueTotal, overdue: overdueTotal, overdueClients: [...perClient.values()].filter((d) => d.overdue > 0).length || overdueClients, dueSoon, sold, paid, percentPaid: sold > 0 ? Math.min(100, Math.round((paid / sold) * 100)) : 0 },
    received,
    spent,
    held,
    books,
    debtors,
    projects: projects
      .filter((p) => perProject.has(p.id))
      .map((p) => ({ id: p.id, name: String(p.name ?? "Project"), ...perProject.get(p.id)! }))
      .sort((a, b) => b.due - a.due),
    headline,
    headlineBn,
  };
}
