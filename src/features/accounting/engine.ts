import { BASE_ACCOUNTS, categoryAccountId, type Account, type Label } from "./chart";
import type { Voucher } from "./types";
import type { Booking } from "@/types/sales";
import type { CustomerPayment } from "@/types/finance/customer";
import type { ContributionPayment } from "@/types/finance/costAllocation";
import type { ProjectExpense, FinancialAdjustment } from "@/types/finance/project";
import type { ContractorPayment } from "@/types/contractor";
import type { Purchase } from "@/types/procurement";
import type { CashAccount } from "@/types/finance/account";
import { countsTowardActualCost } from "@/lib/transactionStatus";
import { indexCostAdjustments } from "@/lib/projectFinance";
import { paidAtPurchase } from "@/lib/purchasePaid";

/**
 * Double-entry books derived at read time from the records the app already keeps, plus hand-entered vouchers. Nothing here is stored, so a
 * report can never drift from its source. Amounts are whole paisa (integers) so totals balance exactly.
 *
 * Two ways of reading the same records:
 *  - "simple": money received from customers is income, project spending is expense.
 *  - "developer": customer money is an advance (liability) and project spending is work in progress (asset) until a flat is handed over,
 *    which is then recorded with journal vouchers.
 */
export type Basis = "simple" | "developer";

export interface Entry {
  no: number;
  date: string;
  debit: string;
  credit: string;
  /** Paisa. */
  amount: number;
  narration: Label;
  ref?: string;
  voucherId?: string;
  /** The screen where the record behind this entry can be changed. */
  href?: string;
}

export interface BookSources {
  vouchers: Voucher[];
  customerPayments: CustomerPayment[];
  contributionPayments: ContributionPayment[];
  expenses: ProjectExpense[];
  contractorPayments: ContractorPayment[];
  purchases: Purchase[];
  adjustments: FinancialAdjustment[];
  accounts: CashAccount[];
  customerNames: Map<string, string>;
  vendorNames: Map<string, string>;
  contractorNames: Map<string, string>;
  bookings?: Booking[];
}

export function chartOfAccounts(cashAccounts: CashAccount[]): Account[] {
  const own: Account[] = cashAccounts.map((c, i) => {
    const money = c.type === "mobile-banking" ? "mobile" : c.type;
    const name = c.bankName && !c.name.includes(c.bankName) ? `${c.name} (${c.bankName})` : c.name;
    return { id: `acc:${c.id}`, code: String((money === "cash" ? 1040 : money === "bank" ? 1060 : 1080) + i), type: "asset", money, name: { en: name, bn: name } };
  });
  return [...BASE_ACCOUNTS, ...own].sort((x, y) => x.code.localeCompare(y.code));
}

const paisa = (n: number) => Math.round(n * 100);

export function buildJournal(src: BookSources, basis: Basis): Entry[] {
  const known = new Set(src.accounts.map((c) => c.id));
  const money = (accountId?: string, method?: string) => {
    if (accountId && known.has(accountId)) return `acc:${accountId}`;
    if (method === "bank-transfer" || method === "cheque" || method === "card") return "bank";
    if (method === "bkash" || method === "nagad" || method === "rocket" || method === "mobile-banking") return "mobile";
    return "cash";
  };
  const changes = indexCostAdjustments(src.adjustments);
  const list: Omit<Entry, "no">[] = [];
  const add = (date: string, debit: string, credit: string, amount: number, narration: Label, ref?: string, voucherId?: string, href?: string) => {
    if (!amount) return;
    // A negative correction is the same entry the other way round.
    list.push({ date: date.slice(0, 10), debit: amount > 0 ? debit : credit, credit: amount > 0 ? credit : debit, amount: Math.abs(amount), narration, ref, voucherId, href });
  };
  const say = (en: string, bn: string, who?: string): Label => ({ en: who ? `${en} — ${who}` : en, bn: who ? `${bn} — ${who}` : bn });
  const developer = basis === "developer";

  for (const p of src.customerPayments) {
    add(p.date, money(undefined, p.method), developer ? "customer-advance" : "sales", paisa(p.amount.amount), say("Received from customer", "গ্রাহকের কাছ থেকে প্রাপ্তি", src.customerNames.get(p.customerId)), p.receiptNumber, undefined, `/admin/sales/payments/${p.id}/edit`);
  }
  for (const p of src.contributionPayments) {
    add(p.date, money(undefined, p.method), "co-owner", paisa(p.amount.amount), say("Received from co-owner", "অংশীদারের কাছ থেকে প্রাপ্তি"), p.receiptNumber, undefined, "/admin/finance/cost-allocations");
  }
  for (const e of src.expenses) {
    if (!countsTowardActualCost(e.status)) continue;
    const head = BASE_ACCOUNTS.some((x) => x.id === categoryAccountId(e.category)) ? categoryAccountId(e.category) : categoryAccountId("Miscellaneous");
    add(e.date, developer ? "wip" : head, money(e.accountId, e.paymentMethod), paisa(e.amount.amount + (changes.get(`expense:${e.id}`) ?? 0)), say("Project expense", "প্রকল্প খরচ", e.description), e.reference, undefined, `/admin/finance/expenses/${e.id}/edit`);
  }
  for (const p of src.contractorPayments) {
    if (!countsTowardActualCost(p.status)) continue;
    add(p.date, developer ? "wip" : "contractor", money(p.accountId, p.paymentMethod), paisa(p.amount.amount + (changes.get(`contractorPayment:${p.id}`) ?? 0)), say("Contractor payment", "ঠিকাদারকে প্রদান", src.contractorNames.get(p.contractorId)), p.reference, undefined, `/admin/construction/contractors/${p.contractorId}`);
  }

  const live = src.vouchers.filter((v) => !v.cancelled);
  const paidByVoucher = new Set(live.map((v) => v.purchaseId).filter(Boolean));
  for (const p of src.purchases) {
    if (p.status === "cancelled") continue;
    // The part paid on the spot goes out of cash; the rest is owed until a payment voucher settles it.
    const paid = paisa(paidAtPurchase(p, paidByVoucher.has(p.id)));
    const owed = paisa(p.total.amount) - paid;
    const who = src.vendorNames.get(p.vendorId);
    const date = p.purchaseDate ?? p.createdAt;
    const head = developer ? "wip" : "materials";
    const href = `/admin/procurement/purchases/${p.id}/edit`;
    add(date, head, money(undefined, p.paymentMethod), paid, say("Materials bought for cash", "নগদে মাল ক্রয়", who), p.invoiceNumber, undefined, href);
    add(date, head, "payable", owed, say("Materials bought on credit", "বাকিতে মাল ক্রয়", who), p.invoiceNumber, undefined, href);
  }
  for (const v of live) {
    const text = [v.payee, v.note].filter(Boolean).join(", ");
    add(v.date, v.debitAccount, v.creditAccount, paisa(v.amount.amount), text ? { en: text, bn: text } : say("Voucher", "ভাউচার"), v.number, v.id, `/admin/finance/books/${v.id}/edit`);
  }

  return list.sort((x, y) => x.date.localeCompare(y.date)).map((e, i) => ({ ...e, no: i + 1 }));
}

/** Debit-minus-credit per account for the given entries. */
export function balances(entries: Entry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    map.set(e.debit, (map.get(e.debit) ?? 0) + e.amount);
    map.set(e.credit, (map.get(e.credit) ?? 0) - e.amount);
  }
  return map;
}

export interface Line {
  account: Account;
  /** Positive in the direction natural to the account's class (contra accounts come out negative). */
  amount: number;
}

function linesOf(accounts: Account[], map: Map<string, number>, type: Account["type"]): Line[] {
  const sign = type === "asset" || type === "expense" ? 1 : -1;
  return accounts.filter((x) => x.type === type && map.get(x.id)).map((account) => ({ account, amount: sign * map.get(account.id)! }));
}
const sum = (lines: Line[]) => lines.reduce((s, l) => s + l.amount, 0);

export function statements(entries: Entry[], accounts: Account[], from: string, to: string) {
  const before = entries.filter((e) => from && e.date < from);
  const period = entries.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
  const upTo = [...before, ...period];

  const inPeriod = balances(period);
  const atEnd = balances(upTo);
  const atStart = balances(before);

  const revenue = linesOf(accounts, inPeriod, "revenue");
  const expenses = linesOf(accounts, inPeriod, "expense");
  const profit = sum(revenue) - sum(expenses);

  const profitOf = (map: Map<string, number>) => sum(linesOf(accounts, map, "revenue")) - sum(linesOf(accounts, map, "expense"));
  const equityOf = (map: Map<string, number>) => sum(linesOf(accounts, map, "equity")) + profitOf(map);

  const invested = -(inPeriod.get("capital") ?? 0);
  const drawn = inPeriod.get("drawings") ?? 0;

  const assets = linesOf(accounts, atEnd, "asset");
  const liabilities = linesOf(accounts, atEnd, "liability");
  const equity = linesOf(accounts, atEnd, "equity");
  const retained = profitOf(atEnd);

  // Cash flow, direct method: every entry where money moves in or out of the business (transfers between own accounts are not a flow).
  const byId = new Map(accounts.map((x) => [x.id, x]));
  const flows = { operating: new Map<string, number>(), investing: new Map<string, number>(), financing: new Map<string, number>() };
  for (const e of period) {
    const dr = byId.get(e.debit);
    const cr = byId.get(e.credit);
    if (!!dr?.money === !!cr?.money) continue;
    const other = dr?.money ? cr : dr;
    if (!other) continue;
    const group = flows[other.flow ?? "operating"];
    group.set(other.id, (group.get(other.id) ?? 0) + (dr?.money ? e.amount : -e.amount));
  }
  const cashOf = (map: Map<string, number>) => accounts.filter((x) => x.money).reduce((s, x) => s + (map.get(x.id) ?? 0), 0);
  const flowLines = (map: Map<string, number>): Line[] => accounts.filter((x) => map.get(x.id)).map((account) => ({ account, amount: map.get(account.id)! }));

  return {
    before,
    period,
    income: { revenue, expenses, totalRevenue: sum(revenue), totalExpense: sum(expenses), profit },
    ownersEquity: { opening: equityOf(atStart), invested, profit, drawn, closing: equityOf(atEnd) },
    position: { assets, liabilities, equity, retained, totalAssets: sum(assets), totalLiabilities: sum(liabilities), totalEquity: sum(equity) + retained },
    cashFlow: {
      operating: flowLines(flows.operating),
      investing: flowLines(flows.investing),
      financing: flowLines(flows.financing),
      opening: cashOf(atStart),
      closing: cashOf(atEnd),
    },
    trial: accounts.filter((x) => atEnd.get(x.id)).map((account) => ({ account, balance: atEnd.get(account.id)! })),
    openingBalances: atStart,
  };
}

/**
 * Booking money written on a booking form but never recorded as a payment, which would leave it out of the books.
 * Compared per customer and project, since a payment isn't tied to a booking.
 */
export function unrecordedBookings(src: BookSources) {
  const groups = new Map<string, { customerId: string; projectId: string; booked: number; sales: Set<string> }>();
  for (const b of src.bookings ?? []) {
    if (b.status === "cancelled" || b.status === "expired") continue;
    // A deleted client's leftover booking: nobody to collect from, and no page to link to.
    if (!src.customerNames.has(b.customerId)) continue;
    const key = `${b.customerId}|${b.projectId}`;
    const g = groups.get(key) ?? { customerId: b.customerId, projectId: b.projectId, booked: 0, sales: new Set<string>() };
    g.booked += b.bookingAmount.amount;
    if (b.convertedSaleId) g.sales.add(b.convertedSaleId);
    groups.set(key, g);
  }
  return [...groups.values()].flatMap((g) => {
    const received = src.customerPayments
      .filter((p) => p.customerId === g.customerId && (!p.projectId || p.projectId === g.projectId || (p.saleId && g.sales.has(p.saleId))))
      .reduce((s, p) => s + p.amount.amount, 0);
    const missing = Math.round((g.booked - received) * 100) / 100;
    return missing > 0 ? [{ customerId: g.customerId, name: src.customerNames.get(g.customerId)!, missing }] : [];
  });
}
