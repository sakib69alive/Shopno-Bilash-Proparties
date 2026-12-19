import type { OwnerSaleSummary } from "@/features/ownerPortal/queries";

export function ownerSaleTotals(summaries: OwnerSaleSummary[]) {
  const shown = summaries.filter((sale) => sale.visible);
  if (shown.length === 0) return null;

  const price = shown.reduce((sum, sale) => sum + sale.price, 0);
  const paid = shown.reduce((sum, sale) => sum + sale.paid, 0);
  const remaining = shown.reduce((sum, sale) => sum + sale.remaining, 0);

  return {
    count: shown.length,
    price,
    paid,
    remaining,
    percent: price > 0 ? Math.min(100, Math.round((paid / price) * 100)) : 0,
  };
}
