import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { T } from "./T";
import type { Account, Label } from "@/features/accounting/chart";
import type { Entry, Line, statements } from "@/features/accounting/engine";
import type { Voucher } from "@/features/accounting/types";

/**
 * The layouts follow the ruled formats of Bangladeshi commerce textbooks, so a printed page reads like an exam answer.
 * Every amount here is in paisa.
 */
const tk = (paisa: number) => {
  const text = (Math.abs(paisa) / 100).toLocaleString("en-IN", { minimumFractionDigits: paisa % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return paisa < 0 ? `(${text})` : text;
};
const L = (en: string, bn: string): Label => ({ en, bn });
const TAKA = L("Taka", "টাকা");

type Data = ReturnType<typeof statements>;
export interface ReportProps {
  data: Data;
  accounts: Account[];
  accountId?: string;
  /** Ledger style: running balance (default) or the two-sided T form. */
  tForm?: boolean;
  /** The ledger of one account, keeping the chosen period; "" shows all accounts. */
  hrefFor: (account: string) => string;
  formatHref: (tForm: boolean) => string;
  /** Income and cash flow list every transaction under its account unless the short textbook summary is chosen. */
  summary?: boolean;
  summaryHref: (summary: boolean) => string;
}
type Get = (id: string) => Account;

const nameOf = (accounts: Account[]): Get => {
  const map = new Map(accounts.map((a) => [a.id, a]));
  return (id) => map.get(id) ?? { id, code: "—", name: L(id, id), type: "asset" };
};

/* ---------- ruled table pieces ---------- */

const line = "border border-border-strong";

/** On a computer the table always fits the page and long text wraps; only narrow screens may scroll sideways. */
function Sheet({ children, min = "36rem", small }: { children: ReactNode; min?: string; small?: boolean }) {
  return (
    <div className="max-lg:overflow-x-auto print:overflow-visible">
      <table
        className={`w-full border-collapse max-lg:min-w-[var(--sheet-min)] print:!min-w-0 ${small ? "text-[0.8125rem] 2xl:text-[0.9375rem] [&_td]:px-1 [&_th]:px-1 2xl:[&_td]:px-1.5 2xl:[&_th]:px-1.5" : "text-[1.0625rem]"}`}
        style={{ "--sheet-min": min } as CSSProperties}
      >
        {children}
      </table>
    </div>
  );
}
const H = ({ children, span, rows, className = "" }: { children?: ReactNode; span?: number; rows?: number; className?: string }) => (
  <th colSpan={span} rowSpan={rows} className={`${line} bg-surface px-2 py-2 text-center align-middle font-semibold ${className}`}>{children}</th>
);
const C = ({ children, span, className = "" }: { children?: ReactNode; span?: number; className?: string }) => (
  <td colSpan={span} className={`${line} px-2.5 py-1.5 align-top ${className}`}>{children}</td>
);
const N = ({ v, className = "" }: { v?: number | null; className?: string }) => (
  <td className={`${line} px-2.5 py-1.5 text-right align-top whitespace-nowrap tabular-nums ${className}`}>{v === null || v === undefined ? "" : tk(v)}</td>
);
/** The textbook's closing rule under a total. */
const total = "font-semibold !border-b-[3px] !border-b-fg [border-bottom-style:double]";

function AccountName({ account, hrefFor, suffix }: { account: Account; hrefFor: ReportProps["hrefFor"]; suffix?: boolean }) {
  return (
    <Link href={hrefFor(account.id)} className="decoration-border-strong hover:text-accent underline decoration-dotted underline-offset-4 print:no-underline">
      <T {...account.name} />
      {suffix && <> <T en="A/C" bn="হিসাব" /></>}
    </Link>
  );
}
const EditLink = ({ href }: { href?: string }) =>
  href ? (
    <Link href={href} className="text-accent ml-2 text-sm font-semibold underline underline-offset-2 print:hidden"><T en="Edit" bn="সম্পাদনা" /></Link>
  ) : null;

const Empty = () => <p className="text-fg-muted text-center text-sm"><T en="No transactions in this period." bn="এই সময়ে কোনো লেনদেন নেই।" /></p>;

/* ---------- journal ---------- */

export function Journal({ data, accounts, hrefFor }: ReportProps) {
  const get = nameOf(accounts);
  const sum = data.period.reduce((s, e) => s + e.amount, 0);
  if (!data.period.length) return <Empty />;
  return (
    <Sheet min="44rem">
      <thead>
        <tr>
          <H className="w-28"><T en="Date" bn="তারিখ" /></H>
          <H><T en="Account titles and explanation" bn="হিসাবের শিরোনাম ও ব্যাখ্যা" /></H>
          <H className="w-16"><T en="L.F." bn="খ. পৃ." /></H>
          <H className="w-36"><T en="Debit (Taka)" bn="ডেবিট টাকা" /></H>
          <H className="w-36"><T en="Credit (Taka)" bn="ক্রেডিট টাকা" /></H>
        </tr>
      </thead>
      <tbody>
        {data.period.map((e) => (
          <tr key={e.no}>
            <C className="whitespace-nowrap">{e.date}</C>
            <C>
              <span className="flex justify-between gap-3"><AccountName account={get(e.debit)} hrefFor={hrefFor} suffix /><span><T en="Dr." bn="ডেবিট" /></span></span>
              <span className="flex justify-between gap-3 pl-8"><AccountName account={get(e.credit)} hrefFor={hrefFor} suffix /><span><T en="Cr." bn="ক্রেডিট" /></span></span>
              <span className="text-fg-muted block text-sm">(<T {...e.narration} />{e.ref ? ` · ${e.ref}` : ""})<EditLink href={e.href} /></span>
            </C>
            <C className="text-center">{get(e.debit).code}<br />{get(e.credit).code}</C>
            <td className={`${line} px-2.5 py-1.5 text-right align-top tabular-nums`}>{tk(e.amount)}</td>
            <td className={`${line} px-2.5 py-1.5 text-right align-top tabular-nums`}><br />{tk(e.amount)}</td>
          </tr>
        ))}
        <tr className="font-semibold"><C /><C><T en="Total" bn="মোট" /></C><C /><N v={sum} className={total} /><N v={sum} className={total} /></tr>
      </tbody>
    </Sheet>
  );
}

/* ---------- ledger ---------- */

interface Posting { e: Entry; dr: number; cr: number; balance: number }

function postings(account: Account, data: Data) {
  const opening = data.openingBalances.get(account.id) ?? 0;
  const rows: Posting[] = [];
  let balance = opening;
  for (const e of data.period) {
    if (e.debit !== account.id && e.credit !== account.id) continue;
    const dr = e.debit === account.id ? e.amount : 0;
    const cr = e.amount - dr;
    balance += dr - cr;
    rows.push({ e, dr, cr, balance });
  }
  return { opening, rows, closing: balance, debit: rows.reduce((s, r) => s + r.dr, 0), credit: rows.reduce((s, r) => s + r.cr, 0) };
}

/** Running-balance form. The J.F. column is the journal entry number. */
function RunningAccount({ account, data, get, hrefFor }: { account: Account; data: Data; get: Get; hrefFor: ReportProps["hrefFor"] }) {
  const { opening, rows, closing, debit, credit } = postings(account, data);
  return (
    <Sheet min="48rem">
      <thead>
        <tr>
          <H rows={2} className="w-28"><T en="Date" bn="তারিখ" /></H>
          <H rows={2}><T en="Particulars" bn="বিবরণ" /></H>
          <H rows={2} className="w-14"><T en="J.F." bn="জা. পৃ." /></H>
          <H rows={2} className="w-32"><T en="Debit" bn="ডেবিট টাকা" /></H>
          <H rows={2} className="w-32"><T en="Credit" bn="ক্রেডিট টাকা" /></H>
          <H span={2}><T en="Balance" bn="ব্যালেন্স" /></H>
        </tr>
        <tr><H className="w-32"><T en="Debit" bn="ডেবিট" /></H><H className="w-32"><T en="Credit" bn="ক্রেডিট" /></H></tr>
      </thead>
      <tbody>
        {opening !== 0 && (
          <tr><C /><C><T en="Balance b/d" bn="প্রারম্ভিক জের (B/D)" /></C><C /><N /><N /><N v={opening > 0 ? opening : null} /><N v={opening < 0 ? -opening : null} /></tr>
        )}
        {rows.map(({ e, dr, cr, balance }) => {
          const other = get(dr ? e.credit : e.debit);
          return (
            <tr key={e.no}>
              <C className="whitespace-nowrap">{e.date}</C>
              <C>
                <AccountName account={other} hrefFor={hrefFor} suffix />
                <span className="text-fg-muted block text-sm"><T {...e.narration} />{e.ref ? ` · ${e.ref}` : ""}<EditLink href={e.href} /></span>
              </C>
              <C className="text-center">{e.no}</C>
              <N v={dr || null} /><N v={cr || null} />
              <N v={balance > 0 ? balance : null} /><N v={balance < 0 ? -balance : null} />
            </tr>
          );
        })}
        <tr className="font-semibold"><C /><C><T en="Total / closing balance" bn="মোট / সমাপনী জের" /></C><C /><N v={debit} className={total} /><N v={credit} className={total} /><N v={closing >= 0 ? closing : null} className={total} /><N v={closing < 0 ? -closing : null} className={total} /></tr>
      </tbody>
    </Sheet>
  );
}

/** Two-sided T form, balanced with c/d and b/d. */
function TAccount({ account, data, get, hrefFor }: { account: Account; data: Data; get: Get; hrefFor: ReportProps["hrefFor"] }) {
  const { opening, rows, closing, debit, credit } = postings(account, data);
  type Cell = { date?: string; name: ReactNode; folio?: number; amount: number };
  const bd = (amount: number): Cell => ({ name: <T en="Balance b/d" bn="ব্যালেন্স b/d" />, amount });
  const cd = (amount: number): Cell => ({ name: <T en="Balance c/d" bn="ব্যালেন্স c/d" />, amount });
  const entry = (r: Posting): Cell => ({ date: r.e.date, name: <AccountName account={get(r.dr ? r.e.credit : r.e.debit)} hrefFor={hrefFor} />, folio: r.e.no, amount: r.dr || r.cr });
  const left = [...(opening > 0 ? [bd(opening)] : []), ...rows.filter((r) => r.dr).map(entry), ...(closing < 0 ? [cd(-closing)] : [])];
  const right = [...(opening < 0 ? [bd(-opening)] : []), ...rows.filter((r) => r.cr).map(entry), ...(closing > 0 ? [cd(closing)] : [])];
  const side = Math.max(debit + Math.max(opening, 0) + Math.max(-closing, 0), credit + Math.max(-opening, 0) + Math.max(closing, 0));
  const cells = (c?: Cell) => (
    <>
      <C className="whitespace-nowrap">{c?.date}</C><C>{c?.name}</C><C className="text-center">{c?.folio}</C><N v={c?.amount} />
    </>
  );
  return (
    <Sheet min="52rem" small>
      <thead>
        <tr>
          {[0, 1].map((i) => [
            <H key={`${i}d`}><T en="Date" bn="তারিখ" /></H>,
            <H key={`${i}p`}><T en="Particulars" bn="বিবরণ" /></H>,
            <H key={`${i}f`}><T en="J.F." bn="জা. পৃ." /></H>,
            <H key={`${i}t`}><T {...TAKA} /></H>,
          ])}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: Math.max(left.length, right.length) }, (_, i) => <tr key={i}>{cells(left[i])}{cells(right[i])}</tr>)}
        <tr className="font-semibold"><C /><C><T en="Total" bn="মোট" /></C><C /><N v={side} className={total} /><C /><C><T en="Total" bn="মোট" /></C><C /><N v={side} className={total} /></tr>
        {closing !== 0 && <tr>{cells(closing > 0 ? bd(closing) : undefined)}{cells(closing < 0 ? bd(-closing) : undefined)}</tr>}
      </tbody>
    </Sheet>
  );
}

const DEBIT_NATURE = new Set(["asset", "expense"]);
const TYPE_NAME: Record<string, Label> = {
  asset: L("Asset", "সম্পদ"), liability: L("Liability", "দায়"), equity: L("Owner's equity", "মালিকানা স্বত্ব"), revenue: L("Income", "আয়"), expense: L("Expense", "ব্যয়"),
};

/** What one account adds up to, and the rule that decides its side. */
function AccountSummary({ account, data }: { account: Account; data: Data }) {
  const { opening, rows, closing, debit, credit } = postings(account, data);
  const debitNature = DEBIT_NATURE.has(account.type) && !account.contra;
  const boxes: [Label, string][] = [
    [L("Opening balance", "প্রারম্ভিক জের"), tk(Math.abs(opening))],
    [L("Total debit", "মোট ডেবিট"), tk(debit)],
    [L("Total credit", "মোট ক্রেডিট"), tk(credit)],
    [closing >= 0 ? L("Closing (Debit)", "সমাপনী জের (ডেবিট)") : L("Closing (Credit)", "সমাপনী জের (ক্রেডিট)"), tk(Math.abs(closing))],
    [L("Transactions", "লেনদেন সংখ্যা"), String(rows.length)],
  ];
  return (
    <div className="flex flex-col gap-3 print:hidden">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        {boxes.map(([label, value]) => (
          <div key={label.en} className="border-border-strong rounded-md border px-3 py-2">
            <p className="text-fg-muted text-sm"><T {...label} /></p>
            <p className="font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <p className="bg-surface text-fg-muted rounded-md px-3 py-2 text-sm">
        <T en="Type" bn="হিসাবের ধরন" />: <strong className="text-fg"><T {...TYPE_NAME[account.type]} /></strong>. {" "}
        {debitNature
          ? <T en="It goes up on the debit side and down on the credit side." bn="বাড়লে ডেবিট, কমলে ক্রেডিট।" />
          : <T en="It goes up on the credit side and down on the debit side." bn="বাড়লে ক্রেডিট, কমলে ডেবিট।" />}
      </p>
    </div>
  );
}

export function Ledger({ data, accounts, accountId, tForm, hrefFor, formatHref }: ReportProps) {
  const get = nameOf(accounts);
  const used = accounts.filter((a) => data.openingBalances.get(a.id) || data.period.some((e) => e.debit === a.id || e.credit === a.id));
  if (!used.length) return <Empty />;
  const one = used.find((a) => a.id === accountId);
  const chip = (on: boolean) => `rounded-md border px-3 py-1.5 text-sm font-semibold ${on ? "bg-fg text-bg border-transparent" : "border-border-strong text-fg-muted"}`;
  const Form = tForm ? TAccount : RunningAccount;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={formatHref(false)} className={chip(!tForm)}><T en="Running balance form" bn="চলমান জের ছক" /></Link>
        <Link href={formatHref(true)} className={chip(!!tForm)}><T en="T form" bn="T ছক" /></Link>
        <span className="text-fg-subtle mx-1">|</span>
        <Link href={hrefFor("")} className={chip(!one)}><T en="All accounts" bn="সব হিসাব" /></Link>
        {used.map((a) => <Link key={a.id} href={hrefFor(a.id)} className={chip(one?.id === a.id)}><T {...a.name} /></Link>)}
      </div>
      {one && <AccountSummary account={one} data={data} />}
      {(one ? [one] : used).map((a) => (
        <section key={a.id} className="break-inside-avoid">
          <div className="mb-1 flex items-baseline justify-between gap-3 font-semibold">
            <span><T en="Dr." bn="ডেবিট" /></span>
            <h3 className="text-center text-base"><T {...a.name} /> <T en="Account" bn="হিসাব" /> <span className="text-fg-subtle text-sm">(<T en="code" bn="কোড" /> {a.code})</span></h3>
            <span><T en="Cr." bn="ক্রেডিট" /></span>
          </div>
          <Form account={a} data={data} get={get} hrefFor={hrefFor} />
        </section>
      ))}
    </div>
  );
}

/* ---------- three-column cash book ---------- */

const KINDS = ["cash", "bank", "mobile"] as const;
type Money = Record<(typeof KINDS)[number], number>;
const zero = (): Money => ({ cash: 0, bank: 0, mobile: 0 });

interface CashRow { date?: string; name: ReactNode; folio?: string; amounts: Money }

export function CashBook({ data, accounts, hrefFor }: ReportProps) {
  const get = nameOf(accounts);
  const open = zero();
  for (const a of accounts) if (a.money) open[a.money] += data.openingBalances.get(a.id) ?? 0;
  const receipts: CashRow[] = [];
  const payments: CashRow[] = [];
  const balance = { ...open };
  if (KINDS.some((k) => open[k])) receipts.push({ name: <T en="Balance b/d" bn="ব্যালেন্স b/d" />, amounts: open });

  for (const e of data.period) {
    const dr = get(e.debit);
    const cr = get(e.credit);
    if (!dr.money && !cr.money) continue;
    const contra = !!dr.money && !!cr.money;
    const put = (list: CashRow[], kind: keyof Money, other: Account) => {
      const amounts = zero();
      amounts[kind] = e.amount;
      list.push({
        date: e.date,
        folio: contra ? "¢" : other.code,
        amounts,
        name: (
          <>
            <AccountName account={other} hrefFor={hrefFor} suffix />
            <span className="text-fg-muted block"><T {...e.narration} /><EditLink href={e.href} /></span>
          </>
        ),
      });
    };
    if (dr.money) { put(receipts, dr.money, cr); balance[dr.money] += e.amount; }
    if (cr.money) { put(payments, cr.money, dr); balance[cr.money] -= e.amount; }
  }
  if (!receipts.length && !payments.length) return <Empty />;

  const sumOf = (rows: CashRow[]) => rows.reduce((s, r) => { for (const k of KINDS) s[k] += r.amounts[k]; return s; }, zero());
  payments.push({ name: <T en="Balance c/d" bn="ব্যালেন্স c/d" />, amounts: balance });
  const left = sumOf(receipts);
  const right = sumOf(payments);
  const cells = (r?: CashRow) => (
    <>
      <C className="whitespace-nowrap">{r?.date}</C><C>{r?.name}</C><C className="text-center">{r?.folio}</C>
      {KINDS.map((k) => <N key={k} v={r?.amounts[k] || null} />)}
    </>
  );
  const heads = (side: Label) => [
    <H key="d"><T en="Date" bn="তারিখ" /></H>,
    <H key="p"><T {...side} /></H>,
    <H key="f"><T en="L.F." bn="খ. পৃ." /></H>,
    <H key="c"><T en="Cash" bn="নগদ" /></H>,
    <H key="b"><T en="Bank" bn="ব্যাংক" /></H>,
    <H key="m"><T en="Mobile" bn="মোবাইল" /></H>,
  ];
  return (
    <>
      <div className="mb-1 flex justify-between font-semibold"><span><T en="Dr." bn="ডেবিট" /></span><span><T en="Cr." bn="ক্রেডিট" /></span></div>
      <Sheet min="70rem" small>
        <thead><tr>{heads(L("Receipts", "প্রাপ্তিসমূহ"))}{heads(L("Payments", "প্রদানসমূহ"))}</tr></thead>
        <tbody>
          {Array.from({ length: Math.max(receipts.length, payments.length) }, (_, i) => <tr key={i}>{cells(receipts[i])}{cells(payments[i])}</tr>)}
          <tr className="font-semibold">
            <C /><C><T en="Total" bn="মোট" /></C><C />{KINDS.map((k) => <N key={k} v={left[k]} className={total} />)}
            <C /><C><T en="Total" bn="মোট" /></C><C />{KINDS.map((k) => <N key={k} v={right[k]} className={total} />)}
          </tr>
        </tbody>
      </Sheet>
      <p className="text-fg-subtle mt-2 text-sm"><T en="¢ = contra entry (between cash, bank and mobile)." bn="¢ = কন্ট্রা এন্ট্রি (নগদ, ব্যাংক ও মোবাইলের মধ্যে)।" /></p>
    </>
  );
}

/* ---------- trial balance ---------- */

export function TrialBalance({ data, hrefFor }: ReportProps) {
  if (!data.trial.length) return <Empty />;
  const dr = data.trial.reduce((s, x) => s + Math.max(0, x.balance), 0);
  const cr = data.trial.reduce((s, x) => s + Math.max(0, -x.balance), 0);
  return (
    <Sheet>
      <thead>
        <tr>
          <H className="w-16"><T en="No." bn="ক্রমিক নং" /></H>
          <H><T en="Account title" bn="হিসাবের শিরোনাম" /></H>
          <H className="w-20"><T en="L.F." bn="খ. পৃ." /></H>
          <H className="w-40"><T en="Debit (Taka)" bn="ডেবিট টাকা" /></H>
          <H className="w-40"><T en="Credit (Taka)" bn="ক্রেডিট টাকা" /></H>
        </tr>
      </thead>
      <tbody>
        {data.trial.map(({ account, balance }, i) => (
          <tr key={account.id}>
            <C className="text-center">{i + 1}</C>
            <C><AccountName account={account} hrefFor={hrefFor} suffix /></C>
            <C className="text-center">{account.code}</C>
            <N v={balance > 0 ? balance : null} /><N v={balance < 0 ? -balance : null} />
          </tr>
        ))}
        <tr className="font-semibold"><C /><C><T en="Total" bn="মোট" /></C><C /><N v={dr} className={total} /><N v={cr} className={total} /></tr>
      </tbody>
    </Sheet>
  );
}

/* ---------- statements: date, particulars, detail column, total column ---------- */

interface Row {
  date?: string;
  text: ReactNode;
  inner?: number;
  outer?: number;
  kind?: "head" | "account" | "total" | "grand";
}

function StatementSheet({ rows }: { rows: Row[] }) {
  return (
    <Sheet>
      <thead>
        <tr><H className="w-32"><T en="Date" bn="তারিখ" /></H><H><T en="Particulars" bn="বিবরণ" /></H><H className="w-44"><T {...TAKA} /></H><H className="w-44"><T {...TAKA} /></H></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={r.kind === "head" || r.kind === "account" ? "font-semibold" : r.kind ? "bg-surface font-semibold" : ""}>
            <C className="whitespace-nowrap">{r.date}</C>
            <C className={r.kind === "account" ? "pl-6" : r.kind ? "" : "pl-10"}>{r.text}</C>
            <N v={r.inner} />
            <N v={r.outer} className={r.kind === "grand" ? total : ""} />
          </tr>
        ))}
      </tbody>
    </Sheet>
  );
}

/** When an account last moved, among the given entries. */
const lastDate = (entries: Entry[], account: string) => entries.findLast((e) => e.debit === account || e.credit === account)?.date;

interface Item { e: Entry; amount: number }

/**
 * A heading, its accounts in the detail column, and their sum in the total column. With `items`, each account opens up into its
 * transactions and gets its own sum.
 */
function group(title: Label, lines: Line[], sumLabel: Label, hrefFor: ReportProps["hrefFor"], options: { dateOf?: (l: Line) => string | undefined; items?: (l: Line) => Item[]; extra?: Row[] } = {}): Row[] {
  const extra = options.extra ?? [];
  const sum = lines.reduce((s, l) => s + l.amount, 0) + extra.reduce((s, r) => s + (r.inner ?? 0), 0);
  return [
    { text: <T {...title} />, kind: "head" },
    ...lines.flatMap((l): Row[] => {
      const name = <AccountName account={l.account} hrefFor={hrefFor} />;
      if (!options.items) return [{ date: options.dateOf?.(l), text: name, inner: l.amount }];
      return [
        { text: name, kind: "account" },
        ...options.items(l).map(({ e, amount }) => ({ date: e.date, text: <><T {...e.narration} />{e.ref ? ` · ${e.ref}` : ""}<EditLink href={e.href} /></>, inner: amount })),
        { text: <><T en="Total" bn="মোট" /> <T {...l.account.name} /></>, outer: l.amount, kind: "account" },
      ];
    }),
    ...extra,
    { text: <T {...sumLabel} />, outer: sum, kind: "total" },
  ];
}

function DetailChoice({ summary, summaryHref }: Pick<ReportProps, "summary" | "summaryHref">) {
  const chip = (on: boolean) => `rounded-md border px-3 py-1.5 text-sm font-semibold ${on ? "bg-fg text-bg border-transparent" : "border-border-strong text-fg-muted"}`;
  return (
    <div className="flex gap-2 print:hidden">
      <Link href={summaryHref(false)} className={chip(!summary)}><T en="Every transaction, with dates" bn="তারিখসহ প্রতিটা লেনদেন" /></Link>
      <Link href={summaryHref(true)} className={chip(!!summary)}><T en="Short summary" bn="সংক্ষেপে (শুধু হিসাবের মোট)" /></Link>
    </div>
  );
}

export function IncomeStatement({ data, hrefFor, summary, summaryHref }: ReportProps) {
  const i = data.income;
  const items = (l: Line) =>
    data.period
      .filter((e) => e.debit === l.account.id || e.credit === l.account.id)
      .map((e) => ({ e, amount: (e.debit === l.account.id) === (l.account.type === "expense") ? e.amount : -e.amount }));
  const options = summary ? { dateOf: (l: Line) => lastDate(data.period, l.account.id) } : { items };
  return (
    <div className="flex flex-col gap-3">
      <DetailChoice summary={summary} summaryHref={summaryHref} />
      <StatementSheet
        rows={[
          ...group(L("Income", "আয়সমূহ"), i.revenue, L("Total income", "মোট আয়"), hrefFor, options),
          ...group(L("Less: expenses", "বাদ: ব্যয়সমূহ"), i.expenses, L("Total expenses", "মোট ব্যয়"), hrefFor, options),
          { text: i.profit >= 0 ? <T en="Net profit" bn="নিট লাভ" /> : <T en="Net loss" bn="নিট ক্ষতি" />, outer: i.profit, kind: "grand" },
        ]}
      />
    </div>
  );
}

export function EquityStatement({ data }: ReportProps) {
  const e = data.ownersEquity;
  const added = e.opening + e.invested + Math.max(e.profit, 0);
  const end = data.period.at(-1)?.date;
  return (
    <StatementSheet
      rows={[
        { date: data.period[0]?.date, text: <T en="Owner's capital at the beginning" bn="প্রারম্ভিক মালিকানা স্বত্ব (মূলধন)" />, inner: e.opening },
        { date: lastDate(data.period, "capital"), text: <T en="Add: additional capital" bn="যোগ: অতিরিক্ত মূলধন" />, inner: e.invested },
        { date: e.profit > 0 ? end : undefined, text: <T en="Add: net profit" bn="যোগ: নিট লাভ" />, inner: Math.max(e.profit, 0) },
        { text: "", outer: added },
        { date: lastDate(data.period, "drawings"), text: <T en="Less: drawings" bn="বাদ: উত্তোলন" />, inner: e.drawn },
        { date: e.profit < 0 ? end : undefined, text: <T en="Less: net loss" bn="বাদ: নিট ক্ষতি" />, inner: Math.max(-e.profit, 0) },
        { text: "", outer: -(e.drawn + Math.max(-e.profit, 0)) },
        { date: end, text: <T en="Owner's equity at the end" bn="সমাপনী মালিকানা স্বত্ব" />, outer: e.closing, kind: "grand" },
      ]}
    />
  );
}

const NON_CURRENT = new Set(["fixed", "land", "acc-dep", "loan"]);

export function Position({ data, hrefFor }: ReportProps) {
  const p = data.position;
  const split = (lines: Line[]) => [lines.filter((l) => NON_CURRENT.has(l.account.id)), lines.filter((l) => !NON_CURRENT.has(l.account.id))];
  const [fixedAssets, currentAssets] = split(p.assets);
  const [longTerm, shortTerm] = split(p.liabilities);
  const upTo = [...data.before, ...data.period];
  const dated = { dateOf: (l: Line) => lastDate(upTo, l.account.id) };
  return (
    <StatementSheet
      rows={[
        { text: <T en="ASSETS" bn="সম্পদসমূহ" />, kind: "head" },
        ...group(L("Non-current assets", "অচলতি সম্পদ"), fixedAssets, L("Total non-current assets", "মোট অচলতি সম্পদ"), hrefFor, dated),
        ...group(L("Current assets", "চলতি সম্পদ"), currentAssets, L("Total current assets", "মোট চলতি সম্পদ"), hrefFor, dated),
        { text: <T en="Total assets" bn="মোট সম্পদ" />, outer: p.totalAssets, kind: "grand" },
        { text: <T en="OWNER'S EQUITY AND LIABILITIES" bn="মালিকানা স্বত্ব ও দায়সমূহ" />, kind: "head" },
        ...group(L("Owner's equity", "মালিকানা স্বত্ব"), p.equity, L("Total owner's equity", "মোট মালিকানা স্বত্ব"), hrefFor, { ...dated, extra: [{ date: upTo.at(-1)?.date, text: <T en="Retained profit (loss)" bn="সঞ্চিত লাভ (ক্ষতি)" />, inner: p.retained }] }),
        ...group(L("Non-current liabilities", "অচলতি (দীর্ঘমেয়াদি) দায়"), longTerm, L("Total non-current liabilities", "মোট অচলতি দায়"), hrefFor, dated),
        ...group(L("Current liabilities", "চলতি দায়"), shortTerm, L("Total current liabilities", "মোট চলতি দায়"), hrefFor, dated),
        { text: <T en="Total owner's equity and liabilities" bn="মোট মালিকানা স্বত্ব ও দায়" />, outer: p.totalEquity + p.totalLiabilities, kind: "grand" },
      ]}
    />
  );
}

export function CashFlow({ data, accounts, hrefFor, summary, summaryHref }: ReportProps) {
  const f = data.cashFlow;
  const get = nameOf(accounts);
  // Money in or out against this account; a move between two money accounts is not a flow.
  const items = (l: Line) =>
    data.period.flatMap((e) => {
      const debitMoney = !!get(e.debit).money;
      if (debitMoney === !!get(e.credit).money) return [];
      return (debitMoney ? e.credit : e.debit) === l.account.id ? [{ e, amount: debitMoney ? e.amount : -e.amount }] : [];
    });
  const options = summary ? { dateOf: (l: Line) => items(l).at(-1)?.e.date } : { items };
  return (
    <div className="flex flex-col gap-3">
      <DetailChoice summary={summary} summaryHref={summaryHref} />
      <StatementSheet
        rows={[
          ...group(L("A. Cash flows from operating activities", "ক. পরিচালন কার্যক্রম থেকে নগদ প্রবাহ"), f.operating, L("Net cash from operating activities", "পরিচালন কার্যক্রমের নিট নগদ প্রবাহ"), hrefFor, options),
          ...group(L("B. Cash flows from investing activities", "খ. বিনিয়োগ কার্যক্রম থেকে নগদ প্রবাহ"), f.investing, L("Net cash from investing activities", "বিনিয়োগ কার্যক্রমের নিট নগদ প্রবাহ"), hrefFor, options),
          ...group(L("C. Cash flows from financing activities", "গ. অর্থায়ন কার্যক্রম থেকে নগদ প্রবাহ"), f.financing, L("Net cash from financing activities", "অর্থায়ন কার্যক্রমের নিট নগদ প্রবাহ"), hrefFor, options),
          { text: <T en="Net increase (decrease) in cash (A + B + C)" bn="নগদের নিট বৃদ্ধি (হ্রাস) (ক + খ + গ)" />, outer: f.closing - f.opening, kind: "total" },
          { text: <T en="Add: opening cash and bank" bn="যোগ: প্রারম্ভিক নগদ ও ব্যাংক" />, outer: f.opening },
          { date: data.period.at(-1)?.date, text: <T en="Closing cash and bank" bn="সমাপনী নগদ ও ব্যাংক" />, outer: f.closing, kind: "grand" },
        ]}
      />
    </div>
  );
}

/* ---------- accounting equation, one row per transaction ---------- */

export function Equation({ data, accounts }: ReportProps) {
  const get = nameOf(accounts);
  const p = data.position;
  const balanced = p.totalAssets === p.totalLiabilities + p.totalEquity;
  const effect = (e: Entry) => {
    const d = { a: 0, l: 0, oe: 0 };
    for (const [id, sign] of [[e.debit, 1], [e.credit, -1]] as const) {
      const type = get(id).type;
      if (type === "asset") d.a += sign * e.amount;
      else if (type === "liability") d.l -= sign * e.amount;
      else d.oe -= sign * e.amount;
    }
    return d;
  };
  const run = { a: 0, l: 0, oe: 0 };
  const add = (d: typeof run) => { run.a += d.a; run.l += d.l; run.oe += d.oe; };
  for (const e of data.before) add(effect(e));
  const opening = { ...run };
  const rows = data.period.map((e) => { const d = effect(e); add(d); return { e, d, after: { ...run } }; });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-lg font-semibold tabular-nums">
        A {tk(p.totalAssets)} = L {tk(p.totalLiabilities)} + OE {tk(p.totalEquity)}{" "}
        <span className={balanced ? "text-success" : "text-error"}>{balanced ? "✓" : "✗"}</span>
      </p>
      <Sheet min="56rem" small>
        <thead>
          <tr>
            <H rows={2} className="w-24"><T en="Date" bn="তারিখ" /></H>
            <H rows={2}><T en="Transaction" bn="লেনদেন" /></H>
            <H span={3}><T en="Effect of this transaction" bn="এই লেনদেনের প্রভাব" /></H>
            <H span={3}><T en="Balance after it" bn="লেনদেনের পরে জের" /></H>
          </tr>
          <tr>{["A", "L", "OE", "A", "L", "OE"].map((x, i) => <H key={i}>{x}</H>)}</tr>
        </thead>
        <tbody>
          <tr className="font-semibold"><C /><C><T en="Opening" bn="প্রারম্ভিক" /></C><N /><N /><N /><N v={opening.a} /><N v={opening.l} /><N v={opening.oe} /></tr>
          {rows.map(({ e, d, after }) => (
            <tr key={e.no}>
              <C className="whitespace-nowrap">{e.date}</C>
              <C><T {...e.narration} /><EditLink href={e.href} /></C>
              <N v={d.a || null} /><N v={d.l || null} /><N v={d.oe || null} />
              <N v={after.a} /><N v={after.l} /><N v={after.oe} />
            </tr>
          ))}
        </tbody>
      </Sheet>
    </div>
  );
}

/* ---------- supplier ledger and voucher list ---------- */

export interface SupplierRow {
  id: string;
  name: string;
  lines: { date: string; text: Label; bought: number; paid: number }[];
}

export function Suppliers({ rows }: { rows: SupplierRow[] }) {
  if (!rows.length) return <Empty />;
  return (
    <div className="flex flex-col gap-6">
      {rows.map((s) => {
        let due = 0;
        return (
          <section key={s.id} className="break-inside-avoid">
            <h3 className="mb-1 text-center font-semibold">{s.name}</h3>
            <Sheet>
              <thead>
                <tr>
                  <H className="w-28"><T en="Date" bn="তারিখ" /></H><H><T en="Particulars" bn="বিবরণ" /></H>
                  <H className="w-36"><T en="Bought (Credit)" bn="ক্রয় (ক্রেডিট)" /></H><H className="w-36"><T en="Paid (Debit)" bn="পরিশোধ (ডেবিট)" /></H><H className="w-36"><T en="Balance due" bn="পাওনা বাকি" /></H>
                </tr>
              </thead>
              <tbody>
                {s.lines.map((l, i) => {
                  due += l.bought - l.paid;
                  return <tr key={i}><C className="whitespace-nowrap">{l.date}</C><C><T {...l.text} /></C><N v={l.bought || null} /><N v={l.paid || null} /><N v={due} /></tr>;
                })}
              </tbody>
            </Sheet>
          </section>
        );
      })}
    </div>
  );
}

export interface PurchaseRow {
  id: string;
  date: string;
  supplier: string;
  material: string;
  quantity: string;
  /** All amounts in paisa. */
  rate: number | null;
  total: number;
  paid: number;
}

export function Purchases({ rows }: { rows: PurchaseRow[] }) {
  if (!rows.length) return <Empty />;
  const sum = (pick: (r: PurchaseRow) => number) => rows.reduce((s, r) => s + pick(r), 0);
  return (
    <Sheet min="56rem">
      <thead>
        <tr>
          <H className="w-28"><T en="Date" bn="তারিখ" /></H><H><T en="Supplier" bn="সরবরাহকারী" /></H><H><T en="Material" bn="মালের নাম" /></H><H><T en="Quantity" bn="পরিমাণ" /></H>
          <H className="w-28"><T en="Rate" bn="দর" /></H><H className="w-32"><T en="Total" bn="মোট দাম" /></H><H className="w-32"><T en="Paid" bn="পরিশোধ" /></H><H className="w-32"><T en="Due" bn="বাকি" /></H>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <C className="whitespace-nowrap">{r.date}</C>
            <C><Link href={`/admin/procurement/purchases/${r.id}`} className="underline-offset-2 hover:underline">{r.supplier}</Link></C>
            <C>{r.material}</C><C className="whitespace-nowrap">{r.quantity}</C>
            <N v={r.rate} /><N v={r.total} /><N v={r.paid} /><N v={r.total - r.paid} />
          </tr>
        ))}
        <tr className="font-semibold">
          <C span={5} className="text-right"><T en="Total" bn="সর্বমোট" /></C>
          <N v={sum((r) => r.total)} className={total} /><N v={sum((r) => r.paid)} className={total} /><N v={sum((r) => r.total - r.paid)} className={total} />
        </tr>
      </tbody>
    </Sheet>
  );
}

export function VoucherList({ vouchers, accounts, hrefFor }: { vouchers: Voucher[]; accounts: Account[]; hrefFor: ReportProps["hrefFor"] }) {
  const get = nameOf(accounts);
  if (!vouchers.length) return <Empty />;
  return (
    <Sheet min="52rem">
      <thead>
        <tr>
          <H className="w-36"><T en="Voucher no." bn="ভাউচার নং" /></H><H className="w-28"><T en="Date" bn="তারিখ" /></H>
          <H><T en="Details" bn="বিবরণ" /></H><H><T en="Debit account" bn="ডেবিট হিসাব" /></H><H><T en="Credit account" bn="ক্রেডিট হিসাব" /></H>
          <H className="w-32"><T {...TAKA} /></H>
        </tr>
      </thead>
      <tbody>
        {vouchers.map((v) => (
          <tr key={v.id} className={v.cancelled ? "text-fg-subtle line-through" : ""}>
            <C><Link href={`/admin/finance/books/${v.id}`} className="text-accent font-semibold underline underline-offset-2">{v.number}</Link></C>
            <C className="whitespace-nowrap">{v.date}</C>
            <C>{[v.payee, v.note].filter(Boolean).join(", ")}</C>
            <C><AccountName account={get(v.debitAccount)} hrefFor={hrefFor} /></C>
            <C><AccountName account={get(v.creditAccount)} hrefFor={hrefFor} /></C>
            <N v={Math.round(v.amount.amount * 100)} />
          </tr>
        ))}
      </tbody>
    </Sheet>
  );
}
