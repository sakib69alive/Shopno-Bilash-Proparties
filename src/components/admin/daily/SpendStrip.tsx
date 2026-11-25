import { formatBDT } from "@/lib/format";

export function SpendStrip({ items }: { items: { label: string; value: number; sub?: string; tone?: "bad" }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 px-4 pt-4 sm:grid-cols-3 sm:px-6 sm:pt-6">
      {items.map((i) => (
        <div key={i.label} className="border-border bg-surface-raised rounded-xl border p-3">
          <p className="text-caption text-fg-subtle">{i.label}</p>
          <p className={`text-h5 font-semibold tabular-nums ${i.tone === "bad" && i.value > 0 ? "text-error" : ""}`}>{formatBDT(i.value)}</p>
          {i.sub && <p className="text-caption text-fg-muted">{i.sub}</p>}
        </div>
      ))}
    </div>
  );
}
