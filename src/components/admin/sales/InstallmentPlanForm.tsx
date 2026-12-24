"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { T } from "@/components/admin/accounting/T";
import { useUiLanguage } from "@/components/ui/UiLanguage";
import { AdminText } from "@/components/admin/AdminLanguage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { createInstallmentPlan, removeInstallmentPlan, type InstallmentFormState } from "@/features/sales/installmentActions";
import { formatBDT, formatDate } from "@/lib/format";
import { addMonths, buildPlan } from "@/lib/installmentPlan";

function Create({ rows }: { rows: number }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" loading={pending} disabled={!rows}>
      <T en={`Create ${rows} installments`} bn={`${rows}টা কিস্তি তৈরি করুন`} />
    </Button>
  );
}

/** One form instead of adding installments one by one. Shown only while a sale has none. */
export function InstallmentPlanForm({ saleId, price, saleDate }: { saleId: string; price: number; saleDate: string }) {
  const sold = saleDate.slice(0, 10);
  const [total, setTotal] = useState(String(Math.round(price)));
  const [down, setDown] = useState("0");
  const [downDate, setDownDate] = useState(sold);
  const [count, setCount] = useState("24");
  const [firstDate, setFirstDate] = useState(addMonths(sold, 1));
  const [every, setEvery] = useState("1");
  const [state, action] = useActionState<InstallmentFormState, FormData>(createInstallmentPlan.bind(null, saleId), {});

  const plan = buildPlan({ total: Number(total), downPayment: Number(down), downDate, count: Number(count), firstDate, everyMonths: Number(every) });
  const rows = "rows" in plan ? plan.rows : [];
  const regular = rows.slice(Number(down) > 0 ? 1 : 0);

  return (
    <form action={action} className="border-border bg-surface-raised flex flex-col gap-3 rounded-lg border p-4">
      <h3 className="font-semibold"><T en="Make the whole plan at once" bn="পুরো কিস্তির plan একবারে বানান" /></h3>
      <p className="text-body-sm text-fg-muted"><T en="Money already received, and any recorded later, fills the earliest installments by itself." bn="আগে পাওয়া টাকা আর পরে যা লিখবেন, সবচেয়ে পুরোনো কিস্তি থেকে নিজে বসে যাবে।" /></p>
      {state.error && <p role="alert" className="bg-error-soft text-error text-body-sm rounded-md px-3 py-2"><AdminText>{state.error}</AdminText></p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Input label="Total price (BDT)" name="total" type="number" min={1} required value={total} onChange={(e) => setTotal(e.target.value)} />
        <Input label="Booking / down payment (BDT)" name="downPayment" type="number" min={0} required value={down} onChange={(e) => setDown(e.target.value)} />
        <Input label="Booking date" name="downDate" type="date" value={downDate} onChange={(e) => setDownDate(e.target.value)} />
        <Input label="Number of installments" name="count" type="number" min={1} max={240} required value={count} onChange={(e) => setCount(e.target.value)} />
        <Input label="First installment date" name="firstDate" type="date" required value={firstDate} onChange={(e) => setFirstDate(e.target.value)} />
        <Select
          label="Client pays"
          name="everyMonths"
          value={every}
          onChange={(e) => setEvery(e.target.value)}
          options={[
            { value: "1", label: "Every month" },
            { value: "2", label: "Every 2 months" },
            { value: "3", label: "Every 3 months" },
            { value: "6", label: "Every 6 months" },
            { value: "12", label: "Every year" },
          ]}
        />
      </div>
      {"error" in plan ? (
        <p className="text-body-sm text-warning"><AdminText>{plan.error}</AdminText></p>
      ) : (
        <ul className="bg-surface text-body-sm rounded-md px-3 py-2">
          {Number(down) > 0 && <li><T en="Booking" bn="Booking" />: <b>{formatBDT(Number(down))}</b> · {formatDate(new Date(downDate))}</li>}
          {regular.length > 0 && (
            <li>
              {regular.length} × <b>{formatBDT(regular[0].amount)}</b> · {formatDate(new Date(regular[0].dueDate))} – {formatDate(new Date(regular[regular.length - 1].dueDate))}
              {regular[regular.length - 1].amount !== regular[0].amount && <> (<T en="last one" bn="শেষেরটা" /> {formatBDT(regular[regular.length - 1].amount)})</>}
            </li>
          )}
          {Number(total) !== Math.round(price) && (
            <li className="text-warning"><T en="This total differs from the flat's price" bn="এই মোট flat-এর দামের সাথে মিলছে না" /> ({formatBDT(price)})</li>
          )}
        </ul>
      )}
      <div><Create rows={rows.length} /></div>
    </form>
  );
}

/** Undo for a plan typed wrongly. Payments stay as they are. */
export function RemovePlanButton({ saleId, count }: { saleId: string; count: number }) {
  const bn = useUiLanguage().locale === "bn";
  const ask = bn ? `এই বিক্রির ${count}টা কিস্তি সব মুছবেন? টাকার হিসাব যেমন আছে থাকবে।` : `Remove all ${count} installments of this sale? Payments are not touched.`;
  return (
    <form action={removeInstallmentPlan.bind(null, saleId)} onSubmit={(e) => { if (!window.confirm(ask)) e.preventDefault(); }}>
      <button type="submit" className="text-fg-subtle hover:text-error text-body-sm underline">
        <T en="Remove whole plan" bn="পুরো plan মুছুন" />
      </button>
    </form>
  );
}
