/** Every sale installment's status with the money actually received counted, not just what was last typed on it. */
import { allocateInstallments, liveInstallmentStatus, type InstallmentShare } from "@/lib/installmentStatus";
import { installmentsOfSale, summarizeSale } from "@/lib/salePayments";
import type { CustomerPayment } from "@/types/finance/customer";
import type { Installment, InstallmentStatus, Sale } from "@/types/sales";

export function installmentShares(sales: Sale[], installments: Installment[], payments: CustomerPayment[], today: Date = new Date()): Map<string, InstallmentShare> {
  const out = new Map<string, InstallmentShare>();
  for (const sale of sales) {
    const rows = installmentsOfSale(installments, sale.id).map((i) => ({ ...i, amount: i.amount.amount }));
    if (!rows.length) continue;
    const paid = summarizeSale(sale, sales.filter((s) => s.customerId === sale.customerId), payments).paid;
    for (const [id, share] of allocateInstallments(rows, paid, today)) out.set(id, share);
  }
  // Rows with no sale behind them have no payments to match, so only their own dates and paid mark count.
  for (const i of installments) {
    if (out.has(i.id)) continue;
    const status = liveInstallmentStatus(i, today);
    out.set(i.id, { paidAmount: status === "paid" ? i.amount.amount : 0, remaining: status === "paid" ? 0 : i.amount.amount, status });
  }
  return out;
}

/** The four statuses the admin lists filter by. */
export const storedStatus = (share: InstallmentShare): InstallmentStatus => (share.status === "partial" || share.status === "upcoming" ? "pending" : share.status);
