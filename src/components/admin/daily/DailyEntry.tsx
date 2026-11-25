"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Hammer, HardHat, Package, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBDT } from "@/lib/format";
import { quickAddContractorPayment, quickAddExpense, quickAddMaterial, quickUndo, type QuickKind, type QuickResult } from "@/features/finance/quickEntryActions";

type Option = { id: string; name: string; unit?: string };
type Mode = QuickKind;

const CATEGORIES = ["Labour", "Transport", "Food", "Tools", "Fuel", "Site Work", "Utilities", "Office", "Miscellaneous"] as const;
const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank-transfer", label: "Bank" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "cheque", label: "Cheque" },
] as const;

const NEW = "__new";
const field = "text-body h-12 w-full rounded-xl border border-border-strong bg-surface-raised px-3.5 text-fg outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent-soft";
const label = "text-label text-fg-muted mb-1.5 block";

function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: readonly { value: T; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("text-body-sm min-h-11 rounded-full border px-4 font-semibold transition-colors", value === o.value ? "border-accent bg-accent text-accent-foreground" : "border-border-strong bg-surface-raised text-fg")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function remember(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* fine */
  }
}
function recall(key: string) {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function DailyEntry({
  projects,
  defaultProjectId,
  initialMode,
  date,
  vendors,
  materials,
  contractors,
  can,
}: {
  projects: Option[];
  defaultProjectId?: string;
  initialMode?: Mode;
  date: string;
  vendors: Option[];
  materials: Option[];
  contractors: Option[];
  can: { expense: boolean; material: boolean; contractor: boolean };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const firstMode: Mode = can.expense ? "expense" : can.material ? "material" : "contractor";
  const [mode, setMode] = useState<Mode>(initialMode && can[initialMode] ? initialMode : firstMode);
  const [projectId, setProjectId] = useState(defaultProjectId ?? (projects.length === 1 ? projects[0].id : ""));
  const [method, setMethod] = useState("cash");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Extract<QuickResult, { ok: true }> | null>(null);

  // expense
  const [category, setCategory] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  // material
  const [materialId, setMaterialId] = useState("");
  const [newMaterial, setNewMaterial] = useState("");
  const [newUnit, setNewUnit] = useState("pcs");
  const [supplierId, setSupplierId] = useState("");
  const [newSupplier, setNewSupplier] = useState("");
  const [qty, setQty] = useState("");
  const [rate, setRate] = useState("");
  const [total, setTotal] = useState("");
  const [paid, setPaid] = useState(true);
  // contractor
  const [contractorId, setContractorId] = useState("");
  const [newContractor, setNewContractor] = useState("");

  useEffect(() => {
    // Pick up what was used last time, so the daily routine is: open, type the amount, save.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of per-device preferences
    if (!defaultProjectId) setProjectId((p) => p || (projects.some((x) => x.id === recall("daily-project")) ? recall("daily-project") : ""));
    const m = recall("daily-method");
    if (METHODS.some((x) => x.value === m)) setMethod(m);
  }, [defaultProjectId, projects]);

  const num = (s: string) => Number(s.replace(/,/g, "")) || 0;
  const unitOfChosen = materials.find((m) => m.id === materialId)?.unit ?? (materialId === NEW ? newUnit : "");

  function onQty(v: string) {
    setQty(v);
    if (num(v) > 0 && num(rate) > 0) setTotal(String(Math.round(num(v) * num(rate) * 100) / 100));
  }
  function onRate(v: string) {
    setRate(v);
    if (num(qty) > 0 && num(v) > 0) setTotal(String(Math.round(num(qty) * num(v) * 100) / 100));
  }
  function onTotal(v: string) {
    setTotal(v);
    if (num(qty) > 0 && num(v) > 0) setRate(String(Math.round((num(v) / num(qty)) * 100) / 100));
  }

  const shownTotal = mode === "material" ? num(total) : num(amount);

  function clear() {
    setAmount("");
    setNote("");
    setQty("");
    setRate("");
    setTotal("");
    setCategory("");
    setNewMaterial("");
    setNewSupplier("");
    setNewContractor("");
  }

  function save() {
    setError("");
    setSaved(null);
    const common = { projectId, date, method, note };
    start(async () => {
      let result: QuickResult;
      try {
        if (mode === "expense") result = await quickAddExpense({ ...common, amount, category });
        else if (mode === "material")
          result = await quickAddMaterial({
            ...common,
            materialId: materialId && materialId !== NEW ? materialId : undefined,
            newMaterial: materialId === NEW ? { name: newMaterial, unit: newUnit } : undefined,
            supplierId: supplierId && supplierId !== NEW ? supplierId : undefined,
            newSupplier: supplierId === NEW ? newSupplier : undefined,
            quantity: qty,
            unitPrice: rate,
            total,
            paid,
          });
        else result = await quickAddContractorPayment({ ...common, amount, contractorId: contractorId && contractorId !== NEW ? contractorId : undefined, newContractor: contractorId === NEW ? newContractor : undefined });
      } catch {
        setError("Could not save. Check your connection and try again.");
        return;
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      remember("daily-project", projectId);
      remember("daily-method", method);
      setSaved(result);
      clear();
      router.refresh();
    });
  }

  async function undo() {
    if (!saved) return;
    const target = saved;
    start(async () => {
      const r = await quickUndo(target.kind, target.id);
      if (!r.ok) setError(r.error ?? "Could not undo.");
      else setSaved(null);
      router.refresh();
    });
  }

  const modes = useMemo(
    () =>
      [
        can.expense && { key: "expense" as const, label: "Khoroch", icon: Hammer },
        can.material && { key: "material" as const, label: "Material", icon: Package },
        can.contractor && { key: "contractor" as const, label: "Labour / Contractor", icon: HardHat },
      ].filter(Boolean) as { key: Mode; label: string; icon: typeof Hammer }[],
    [can],
  );

  if (modes.length === 0) return <p className="text-body-sm text-fg-muted">Your role cannot record daily entries.</p>;

  return (
    <div className="border-border bg-surface-raised flex flex-col gap-5 rounded-2xl border p-4 sm:p-5">
      <div role="tablist" className="bg-surface grid gap-1 rounded-xl p-1" style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}>
        {modes.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={mode === m.key}
            onClick={() => {
              setMode(m.key);
              setError("");
            }}
            className={cn("text-body-sm flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 font-semibold transition-colors", mode === m.key ? "bg-accent text-accent-foreground shadow-sm" : "text-fg-muted")}
          >
            <m.icon aria-hidden className="size-4" />
            {m.label}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="daily-project" className={label}>Which project?</label>
        <select id="daily-project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className={field}>
          <option value="">{projects.length ? "Choose a project" : "No projects yet"}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {mode === "expense" && (
        <>
          <div>
            <span className={label}>What was it for?</span>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={cn("text-body-sm min-h-11 rounded-full border px-4 font-semibold transition-colors", category === c ? "border-accent bg-accent text-accent-foreground" : "border-border-strong bg-surface-raised text-fg")}>
                  {c}
                </button>
              ))}
            </div>
            <input aria-label="Other category" value={CATEGORIES.includes(category as never) ? "" : category} onChange={(e) => setCategory(e.target.value)} placeholder="…or type something else" className={cn(field, "mt-2")} />
          </div>
          <Amount value={amount} onChange={setAmount} />
        </>
      )}

      {mode === "material" && (
        <>
          <div>
            <label htmlFor="daily-material" className={label}>Which material?</label>
            <select id="daily-material" value={materialId} onChange={(e) => setMaterialId(e.target.value)} className={field}>
              <option value="">Choose…</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>{m.name}{m.unit ? ` (${m.unit})` : ""}</option>
              ))}
              <option value={NEW}>+ A material not in the list</option>
            </select>
            {materialId === NEW && (
              <div className="mt-2 grid grid-cols-[1fr_6rem] gap-2">
                <input aria-label="New material name" value={newMaterial} onChange={(e) => setNewMaterial(e.target.value)} placeholder="Name, e.g. Shah Cement" className={field} />
                <input aria-label="Unit" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder="Unit" className={field} />
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="daily-qty" className={label}>Quantity{unitOfChosen ? ` (${unitOfChosen})` : ""}</label>
              <input id="daily-qty" inputMode="decimal" value={qty} onChange={(e) => onQty(e.target.value)} placeholder="0" className={field} />
            </div>
            <div>
              <label htmlFor="daily-rate" className={label}>Rate ৳</label>
              <input id="daily-rate" inputMode="decimal" value={rate} onChange={(e) => onRate(e.target.value)} placeholder="0" className={field} />
            </div>
            <div>
              <label htmlFor="daily-total" className={label}>Total ৳</label>
              <input id="daily-total" inputMode="decimal" value={total} onChange={(e) => onTotal(e.target.value)} placeholder="0" className={cn(field, "font-semibold")} />
            </div>
          </div>
          <p className="text-caption text-fg-subtle -mt-3">Type quantity and rate — the total is worked out. Or type the total and quantity — the rate is worked out.</p>
          <div>
            <label htmlFor="daily-supplier" className={label}>Bought from</label>
            <select id="daily-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={field}>
              <option value="">Choose…</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
              <option value={NEW}>+ A shop not in the list</option>
            </select>
            {supplierId === NEW && <input aria-label="New supplier name" value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} placeholder="Shop / supplier name" className={cn(field, "mt-2")} />}
          </div>
          <div>
            <span className={label}>Did you pay?</span>
            <Chips value={paid ? "paid" : "due"} onChange={(v) => setPaid(v === "paid")} options={[{ value: "paid", label: "Paid now" }, { value: "due", label: "Not paid yet (baki)" }]} />
          </div>
        </>
      )}

      {mode === "contractor" && (
        <>
          <div>
            <label htmlFor="daily-contractor" className={label}>Who was paid?</label>
            <select id="daily-contractor" value={contractorId} onChange={(e) => setContractorId(e.target.value)} className={field}>
              <option value="">Choose…</option>
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              <option value={NEW}>+ Someone not in the list</option>
            </select>
            {contractorId === NEW && <input aria-label="New contractor name" value={newContractor} onChange={(e) => setNewContractor(e.target.value)} placeholder="Name of the mistri / team" className={cn(field, "mt-2")} />}
          </div>
          <Amount value={amount} onChange={setAmount} />
        </>
      )}

      {(mode !== "material" || paid) && (
        <div>
          <span className={label}>Paid by</span>
          <Chips value={method} onChange={setMethod} options={METHODS} />
        </div>
      )}

      <div>
        <label htmlFor="daily-note" className={label}>Note (optional)</label>
        <input id="daily-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to remember" className={field} />
      </div>

      {error && (
        <p role="alert" className="bg-error-soft text-error text-body-sm rounded-xl px-3.5 py-3">{error}</p>
      )}
      {saved && !error && (
        <div role="status" className="bg-accent-soft text-accent-strong flex items-center gap-3 rounded-xl px-3.5 py-3">
          <Check aria-hidden className="size-5 shrink-0" />
          <p className="text-body-sm flex-1">Saved: <b>{saved.label}</b> — {formatBDT(saved.amount)}</p>
          <button type="button" onClick={undo} disabled={pending} className="text-body-sm inline-flex items-center gap-1.5 font-semibold underline">
            <Undo2 aria-hidden className="size-4" />
            Undo
          </button>
        </div>
      )}

      <button type="button" onClick={save} disabled={pending} className="bg-accent text-accent-foreground text-body min-h-14 w-full rounded-2xl px-4 font-semibold disabled:opacity-60">
        {pending ? "Saving…" : shownTotal > 0 ? `Save ${formatBDT(shownTotal)}` : "Save"}
      </button>
    </div>
  );
}

function Amount({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="daily-amount" className={label}>How much? (৳)</label>
      <input id="daily-amount" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0" className={cn(field, "h-14 text-xl font-semibold")} />
    </div>
  );
}
