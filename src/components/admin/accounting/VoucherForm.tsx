"use client";

import { useActionState, useState } from "react";
import { createVoucher, updateVoucher, type VoucherFormState } from "@/features/accounting/actions";
import { accountsFor, VOUCHER_RULES, VOUCHER_TYPES, type Account, type VoucherType } from "@/features/accounting/chart";
import { useUiLanguage } from "@/components/ui/UiLanguage";

export interface DuePurchase {
  id: string;
  label: string;
  due: number;
}

const field = "border-border-strong bg-surface-raised text-fg h-11 w-full rounded-md border px-3 text-base";

export interface VoucherValues {
  id: string;
  type: VoucherType;
  values: Record<string, string>;
}

export function VoucherForm({ accounts, purchases, today, editing }: { accounts: Account[]; purchases: DuePurchase[]; today: string; editing?: VoucherValues }) {
  const bn = useUiLanguage().locale === "bn";
  const [type, setType] = useState<VoucherType>(editing?.type ?? "expense");
  const [state, action, pending] = useActionState<VoucherFormState, FormData>(editing ? updateVoucher : createVoucher, {});
  // Controlled, so a refused entry keeps what was typed (React resets uncontrolled fields after an action).
  const [values, setValues] = useState<Record<string, string>>(editing?.values ?? { date: today });
  const bind = (name: string) => ({ name, value: values[name] ?? "", onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })) });
  const rule = VOUCHER_RULES[type];

  const side = (name: "debit" | "credit") => {
    const options = accountsFor(rule[name], accounts);
    if (options.length === 1) return null;
    const label = rule[name === "debit" ? "debitLabel" : "creditLabel"];
    return (
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {bn ? label.bn : label.en}
        <select {...bind(name)} required className={field}>
          <option value="">{bn ? "বাছুন…" : "Choose…"}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>{bn ? o.name.bn : o.name.en}</option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {bn ? "লেনদেনের ধরন" : "Kind of entry"}
        <select name="type" value={type} onChange={(e) => { setType(e.target.value as VoucherType); setValues((v) => ({ ...v, debit: "", credit: "" })); }} className={field}>
          {VOUCHER_TYPES.map((t) => (
            <option key={t} value={t}>{bn ? VOUCHER_RULES[t].label.bn : VOUCHER_RULES[t].label.en}</option>
          ))}
        </select>
      </label>
      {type === "supplier" && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {bn ? "কোন বাকি কেনার টাকা" : "Which unpaid purchase"}
          <select {...bind("purchaseId")} required className={field}>
            <option value="">{purchases.length ? (bn ? "বাছুন…" : "Choose…") : bn ? "কোনো বাকি কেনা নেই" : "Nothing is unpaid"}</option>
            {purchases.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {bn ? "তারিখ" : "Date"}
          <input type="date" {...bind("date")} required className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {bn ? "টাকার অঙ্ক" : "Amount (BDT)"}
          <input type="number" {...bind("amount")} required min="0.01" step="0.01" inputMode="decimal" className={field} />
        </label>
      </div>
      {side("debit")}
      {side("credit")}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {type === "salary" ? (bn ? "কর্মচারীর নাম" : "Employee name") : bn ? "কাকে / কার কাছ থেকে" : "Paid to / received from"}
        <input {...bind("payee")} required={type === "salary" || type === "refund"} maxLength={120} className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {type === "salary" ? (bn ? "কোন মাসের বেতন, অন্য বিবরণ" : "Month and other details") : bn ? "বিবরণ" : "Details"}
        <input {...bind("note")} maxLength={300} className={field} />
      </label>
      {state.error && <p role="alert" className="text-error text-sm">{state.error}</p>}
      <button type="submit" disabled={pending} className="bg-accent text-accent-foreground h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-60">
        {pending ? (bn ? "সংরক্ষণ হচ্ছে…" : "Saving…") : editing ? (bn ? "পরিবর্তন সংরক্ষণ করুন" : "Save changes") : bn ? "ভাউচার সংরক্ষণ করুন" : "Save voucher"}
      </button>
    </form>
  );
}
