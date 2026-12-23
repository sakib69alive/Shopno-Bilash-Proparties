import type { Purchase } from "@/types/procurement";

/**
 * Taka handed over at the time of buying. A part payment keeps its amount even after the rest is settled, so it is never lost;
 * a purchase marked "paid" with no payment voucher was paid in full on the spot.
 */
export function paidAtPurchase(p: Pick<Purchase, "paymentStatus" | "paidAmount" | "total">, settledByVoucher: boolean): number {
  if (p.paymentStatus === "paid" && !settledByVoucher) return p.total.amount;
  if (p.paymentStatus === "unpaid") return 0;
  return Math.min(p.paidAmount?.amount ?? 0, p.total.amount);
}
