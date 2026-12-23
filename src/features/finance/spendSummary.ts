import "server-only";
import { canAccessProject } from "@/lib/projectScope";
import { countsTowardActualCost } from "@/lib/transactionStatus";
import { projectExpenseRepository } from "@/features/finance/repository";
import { contractorPaymentRepository } from "@/features/contractors/repository";
import { purchaseRepository } from "@/features/procurement/repository";
import type { User } from "@/types/user";
import { paidAtPurchase } from "@/lib/purchasePaid";

export interface SpendSummary {
  today: string;
  spentToday: number;
  spentTodayCash: number;
  spentTodayBank: number;
  spentMonth: number;
  /** Material bought (paid or not). */
  materialToday: number;
  materialMonth: number;
  /** Material bought and not paid for yet: the most that can still be owed to suppliers. */
  materialOwed: number;
  materialOwedCount: number;
}

export const todayInDhaka = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

/** Today's and this month's spending and material buying, for the Khoroch and Materials pages. Same status filters as the reports. */
export async function getSpendSummary(user: User, projectId?: string): Promise<SpendSummary> {
  const today = todayInDhaka();
  const month = today.slice(0, 7);
  const [expenses, contractor, purchases] = await Promise.all([projectExpenseRepository.list(), contractorPaymentRepository.list(), purchaseRepository.list()]);
  const mine = (id: string) => canAccessProject(user, id) && (!projectId || id === projectId);
  const s: SpendSummary = { today, spentToday: 0, spentTodayCash: 0, spentTodayBank: 0, spentMonth: 0, materialToday: 0, materialMonth: 0, materialOwed: 0, materialOwedCount: 0 };

  const spend = (date: string, amount: number, method?: string) => {
    if (date.slice(0, 7) === month) s.spentMonth += amount;
    if (date.slice(0, 10) === today) {
      s.spentToday += amount;
      if (method === "cash") s.spentTodayCash += amount;
      else if (method) s.spentTodayBank += amount;
    }
  };
  for (const e of expenses) if (mine(e.projectId) && countsTowardActualCost(e.status)) spend(e.date, e.amount.amount, e.paymentMethod);
  for (const c of contractor) if (mine(c.projectId) && countsTowardActualCost(c.status)) spend(c.date, c.amount.amount, c.paymentMethod);
  for (const p of purchases) {
    if (p.status === "cancelled" || !mine(p.projectId)) continue;
    const date = p.purchaseDate ?? "";
    if (date.slice(0, 7) === month) s.materialMonth += p.total.amount;
    if (date.slice(0, 10) === today) s.materialToday += p.total.amount;
    const paid = paidAtPurchase(p, false);
    spend(date, paid, p.paymentMethod);
    if (paid < p.total.amount) {
      s.materialOwed += p.total.amount - paid;
      s.materialOwedCount += 1;
    }
  }
  return s;
}
