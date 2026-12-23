import { DEFAULT_EXPENSE_CATEGORIES } from "@/config/expenseCategories";

/** Both languages travel together, so every screen can switch without a dictionary lookup. */
export interface Label {
  en: string;
  bn: string;
}

export type AccountClass = "asset" | "liability" | "equity" | "revenue" | "expense";

export interface Account {
  id: string;
  /** Ledger folio number (খতিয়ান পৃষ্ঠা). */
  code: string;
  name: Label;
  type: AccountClass;
  /** Cash, bank or mobile money — what the cash book and cash flow statement follow. */
  money?: "cash" | "bank" | "mobile";
  /** Reduces its class: drawings (equity), accumulated depreciation (asset). */
  contra?: boolean;
  /** Where money moving against this account lands in the cash flow statement. */
  flow?: "investing" | "financing";
}

const a = (id: string, code: string, type: AccountClass, en: string, bn: string, extra: Partial<Account> = {}): Account => ({ id, code, type, name: { en, bn }, ...extra });

const CATEGORY_BN: Record<string, string> = {
  Construction: "নির্মাণ খরচ",
  Labour: "শ্রমিক মজুরি",
  Contractor: "ঠিকাদার খরচ",
  Material: "নির্মাণ সামগ্রী খরচ",
  Equipment: "সরঞ্জাম খরচ",
  Machinery: "যন্ত্রপাতি খরচ",
  Transport: "পরিবহন খরচ",
  "Site Work": "সাইটের কাজ",
  Utilities: "বিদ্যুৎ, পানি ও গ্যাস",
  Office: "অফিস খরচ",
  Staff: "কর্মচারী খরচ",
  Travel: "যাতায়াত খরচ",
  Professional: "পেশাদার ফি",
  "Legal/Government": "আইনি ও সরকারি ফি",
  Miscellaneous: "বিবিধ খরচ",
};

export const categoryAccountId = (category: string) => `exp:${category}`;

export const BASE_ACCOUNTS: Account[] = [
  a("cash", "1010", "asset", "Cash in hand", "হাতে নগদ", { money: "cash" }),
  a("bank", "1020", "asset", "Bank (account not named)", "ব্যাংক (হিসাব উল্লেখ নেই)", { money: "bank" }),
  a("mobile", "1030", "asset", "Mobile banking", "মোবাইল ব্যাংকিং", { money: "mobile" }),
  a("receivable", "1100", "asset", "Accounts receivable", "প্রাপ্য হিসাব (দেনাদার)"),
  a("advance-paid", "1110", "asset", "Advances and loans given", "প্রদত্ত অগ্রিম ও ঋণ"),
  a("wip", "1200", "asset", "Construction work in progress", "নির্মাণাধীন কাজ"),
  a("fixed", "1500", "asset", "Furniture and equipment", "আসবাবপত্র ও সরঞ্জাম", { flow: "investing" }),
  a("land", "1510", "asset", "Land and building", "জমি ও দালান", { flow: "investing" }),
  a("acc-dep", "1590", "asset", "Accumulated depreciation", "পুঞ্জীভূত অবচয়", { contra: true }),

  a("payable", "2010", "liability", "Accounts payable (suppliers)", "প্রদেয় হিসাব (পাওনাদার)"),
  a("customer-advance", "2020", "liability", "Advance from customers", "গ্রাহকের অগ্রিম"),
  a("co-owner", "2030", "liability", "Money from co-owners", "অংশীদারদের জমা"),
  a("outstanding", "2040", "liability", "Outstanding expenses", "বকেয়া খরচ"),
  a("loan", "2100", "liability", "Loans", "ঋণ", { flow: "financing" }),

  a("capital", "3010", "equity", "Owner's capital", "মালিকের মূলধন", { flow: "financing" }),
  a("drawings", "3090", "equity", "Drawings", "উত্তোলন", { contra: true, flow: "financing" }),

  a("sales", "4010", "revenue", "Sales revenue", "বিক্রয় আয়"),
  a("other-income", "4090", "revenue", "Other income", "অন্যান্য আয়"),

  a("cost-of-sales", "5000", "expense", "Cost of sales", "বিক্রীত পণ্যের ব্যয়"),
  a("materials", "5010", "expense", "Material purchases", "মালামাল ক্রয়"),
  a("contractor", "5020", "expense", "Contractor payments", "ঠিকাদারের বিল"),
  ...DEFAULT_EXPENSE_CATEGORIES.map((c, i) => a(categoryAccountId(c), String(5100 + i), "expense", `${c} expense`, CATEGORY_BN[c] ?? c)),
  a("salary", "5200", "expense", "Salaries and wages", "বেতন ও মজুরি"),
  a("rent", "5210", "expense", "Office rent", "অফিস ভাড়া"),
  a("marketing", "5220", "expense", "Advertising", "বিজ্ঞাপন খরচ"),
  a("bank-charge", "5900", "expense", "Bank charges", "ব্যাংক চার্জ"),
  a("interest", "5910", "expense", "Interest expense", "সুদ খরচ"),
  a("depreciation", "5920", "expense", "Depreciation", "অবচয় খরচ"),
  a("tax", "5930", "expense", "VAT and tax", "ভ্যাট ও কর"),
];

export const VOUCHER_TYPES = ["expense", "salary", "transfer", "supplier", "refund", "capital", "drawings", "loan-in", "loan-out", "income", "journal"] as const;
export type VoucherType = (typeof VOUCHER_TYPES)[number];

/** For each kind of entry: which accounts may be debited and credited. "money" = any cash, bank or mobile account. */
export const VOUCHER_RULES: Record<VoucherType, { label: Label; debit: string; credit: string; debitLabel: Label; creditLabel: Label }> = {
  expense: { label: { en: "Office / other expense", bn: "অফিস ও অন্যান্য খরচ" }, debit: "expense", credit: "money", debitLabel: { en: "Expense head", bn: "খরচের খাত" }, creditLabel: { en: "Paid from", bn: "যেখান থেকে দেওয়া হলো" } },
  salary: { label: { en: "Salary payment", bn: "বেতন প্রদান" }, debit: "salary", credit: "money", debitLabel: { en: "Account", bn: "হিসাব" }, creditLabel: { en: "Paid from", bn: "যেখান থেকে দেওয়া হলো" } },
  transfer: { label: { en: "Deposit / withdraw / transfer", bn: "ব্যাংকে জমা / উত্তোলন / স্থানান্তর" }, debit: "money", credit: "money", debitLabel: { en: "Money goes to", bn: "টাকা যাবে" }, creditLabel: { en: "Money comes from", bn: "টাকা আসবে" } },
  supplier: { label: { en: "Supplier payment", bn: "সরবরাহকারীকে পরিশোধ" }, debit: "payable", credit: "money", debitLabel: { en: "Account", bn: "হিসাব" }, creditLabel: { en: "Paid from", bn: "যেখান থেকে দেওয়া হলো" } },
  refund: { label: { en: "Money returned (refund)", bn: "টাকা ফেরত" }, debit: "refundable", credit: "money", debitLabel: { en: "Whose money is returned", bn: "কোন টাকা ফেরত" }, creditLabel: { en: "Paid from", bn: "যেখান থেকে দেওয়া হলো" } },
  capital: { label: { en: "Capital invested", bn: "মূলধন আনয়ন" }, debit: "money", credit: "capital", debitLabel: { en: "Received in", bn: "যেখানে জমা হলো" }, creditLabel: { en: "Account", bn: "হিসাব" } },
  drawings: { label: { en: "Owner's drawings", bn: "মালিকের উত্তোলন" }, debit: "drawings", credit: "money", debitLabel: { en: "Account", bn: "হিসাব" }, creditLabel: { en: "Taken from", bn: "যেখান থেকে নেওয়া হলো" } },
  "loan-in": { label: { en: "Loan received", bn: "ঋণ গ্রহণ" }, debit: "money", credit: "loan", debitLabel: { en: "Received in", bn: "যেখানে জমা হলো" }, creditLabel: { en: "Account", bn: "হিসাব" } },
  "loan-out": { label: { en: "Loan repaid", bn: "ঋণ পরিশোধ" }, debit: "loan", credit: "money", debitLabel: { en: "Account", bn: "হিসাব" }, creditLabel: { en: "Paid from", bn: "যেখান থেকে দেওয়া হলো" } },
  income: { label: { en: "Other income received", bn: "অন্যান্য আয় প্রাপ্তি" }, debit: "money", credit: "revenue", debitLabel: { en: "Received in", bn: "যেখানে জমা হলো" }, creditLabel: { en: "Income head", bn: "আয়ের খাত" } },
  journal: { label: { en: "Journal entry (any account)", bn: "সাধারণ জাবেদা (যেকোনো হিসাব)" }, debit: "any", credit: "any", debitLabel: { en: "Debit", bn: "ডেবিট" }, creditLabel: { en: "Credit", bn: "ক্রেডিট" } },
};

export function accountsFor(rule: string, accounts: Account[]): Account[] {
  if (rule === "any") return accounts;
  if (rule === "money") return accounts.filter((x) => x.money);
  // A refund reverses money taken from a customer or a co-owner.
  if (rule === "refundable") return accounts.filter((x) => x.id === "sales" || x.id === "co-owner" || x.id === "customer-advance");
  if (rule === "expense" || rule === "revenue") return accounts.filter((x) => x.type === rule);
  return accounts.filter((x) => x.id === rule);
}
