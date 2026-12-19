import "server-only";
import { canAccessProject, filterVisibleProjectsList } from "@/lib/projectScope";
import { countsTowardActualCost } from "@/lib/transactionStatus";
import { projectRepository } from "@/features/projects/repository";
import { unitRepository } from "@/features/units/repository";
import { projectBudgetRepository, projectExpenseRepository } from "@/features/finance/repository";
import { contractorPaymentRepository } from "@/features/contractors/repository";
import { materialRepository, purchaseRepository, vendorRepository } from "@/features/procurement/repository";
import type { User } from "@/types/user";

export interface TypicalCost {
  category: string;
  average: number;
  count: number;
}

export interface DeskProject {
  id: string;
  name: string;
  /** Distinct people (clients, shareholders, landowner shares) who own at least one unit. */
  ownerCount: number;
  unitCount: number;
  budget: number;
  spent: number;
  remaining: number;
  /** Spent so far ÷ owners — "what has each person's share cost until now". */
  spentPerOwner: number;
  /** Budget left ÷ owners. */
  remainingPerOwner: number;
  typical: TypicalCost[];
}

export interface DeskMaterialLine {
  id: string;
  title: string;
  vendor: string;
  project: string;
  total: number;
  paid: boolean;
}

export interface TodayDesk {
  today: string;
  projects: DeskProject[];
  materialsToday: DeskMaterialLine[];
}

export const todayInDhaka = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

/** Everything the "Today" page needs, with the same status filters as the reports (cancelled/rejected never count). */
export async function getTodayDesk(user: User): Promise<TodayDesk> {
  const today = todayInDhaka();
  const [allProjects, units, budgets, expenses, contractor, purchases, vendors, materials] = await Promise.all([
    projectRepository.list(), unitRepository.list(), projectBudgetRepository.list(), projectExpenseRepository.list(),
    contractorPaymentRepository.list(), purchaseRepository.list(), vendorRepository.list(), materialRepository.list(),
  ]);
  const projects = filterVisibleProjectsList(user, allProjects);
  const projectName = new Map(allProjects.map((p) => [p.id, p.name]));
  const vendorName = new Map(vendors.map((v) => [v.id, v.name]));
  const materialById = new Map(materials.map((m) => [m.id, m]));

  const desk: DeskProject[] = projects.map((p) => {
    const mine = units.filter((u) => u.projectId === p.id);
    const owners = new Set<string>();
    for (const u of mine) {
      if (u.customerId) owners.add(`c:${u.customerId}`);
      else if (u.shareholderId) owners.add(`s:${u.shareholderId}`);
      else if (u.landownerAllocationId) owners.add(`l:${u.landownerAllocationId}`);
    }
    const budget = budgets.filter((b) => b.projectId === p.id).reduce((s, b) => s + b.budgeted.amount, 0);
    const projectExpenses = expenses.filter((e) => e.projectId === p.id && countsTowardActualCost(e.status));
    const spent =
      projectExpenses.reduce((s, e) => s + e.amount.amount, 0) +
      contractor.filter((c) => c.projectId === p.id && countsTowardActualCost(c.status)).reduce((s, c) => s + c.amount.amount, 0) +
      purchases.filter((x) => x.projectId === p.id && x.status !== "cancelled").reduce((s, x) => s + x.total.amount, 0);

    const byCategory = new Map<string, { sum: number; count: number }>();
    for (const e of projectExpenses) {
      const row = byCategory.get(e.category) ?? { sum: 0, count: 0 };
      row.sum += e.amount.amount;
      row.count += 1;
      byCategory.set(e.category, row);
    }
    const typical = [...byCategory.entries()]
      .map(([category, r]) => ({ category, average: Math.round(r.sum / r.count), count: r.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const ownerCount = owners.size;
    const remaining = Math.max(0, budget - spent);
    return {
      id: p.id,
      name: p.name,
      ownerCount,
      unitCount: mine.length,
      budget,
      spent,
      remaining,
      spentPerOwner: ownerCount ? Math.round(spent / ownerCount) : 0,
      remainingPerOwner: ownerCount ? Math.round(remaining / ownerCount) : 0,
      typical,
    };
  });

  const materialsToday: DeskMaterialLine[] = purchases
    .filter((x) => (x.purchaseDate ?? "").slice(0, 10) === today && x.status !== "cancelled" && canAccessProject(user, x.projectId))
    .map((x) => {
      const m = x.materialId ? materialById.get(x.materialId) : undefined;
      return {
        id: x.id,
        title: `${x.quantity ?? ""} ${x.unit ?? ""} ${m?.name ?? "Material"}`.replace(/\s+/g, " ").trim(),
        vendor: vendorName.get(x.vendorId) ?? "Supplier",
        project: projectName.get(x.projectId) ?? "",
        total: x.total.amount,
        paid: x.paymentStatus === "paid",
      };
    });

  return { today, projects: desk, materialsToday };
}
