/** What one owner is told about a budget split: each flat's figure, parking, and anything still owed from before. Plain functions, so the app notice, the WhatsApp text and the screen agree. */
import { computeContributionState } from "@/lib/contributionStatus";
import { formatBDT, formatDate } from "@/lib/format";
import type { ContributionAdjustment, CostAllocation, OwnerContribution } from "@/types/finance/costAllocation";

export interface EarlierDue {
  title: string;
  outstanding: number;
  fine: number;
}

/**
 * Unpaid money from the same project's other splits for the same owner. With `before` (a published bill's own creation time),
 * only splits sent out earlier count, so an old message never starts calling a newer bill "earlier dues".
 */
export function earlierDues(
  owner: { ownerType: string; ownerId: string },
  projectId: string,
  excludeAllocationId: string,
  allocations: CostAllocation[],
  contributions: OwnerContribution[],
  adjustments: ContributionAdjustment[],
  before?: string,
): EarlierDue[] {
  const byId = new Map(allocations.map((a) => [a.id, a]));
  return contributions.flatMap((c) => {
    if (c.ownerType !== owner.ownerType || c.ownerId !== owner.ownerId || c.projectId !== projectId) return [];
    if (c.costAllocationId === excludeAllocationId || (before && c.createdAt >= before)) return [];
    const allocation = byId.get(c.costAllocationId);
    if (!allocation || allocation.status === "cancelled") return [];
    const state = computeContributionState(c, allocation, adjustments.filter((a) => a.contributionId === c.id));
    return state.outstanding > 0 ? [{ title: allocation.title, outstanding: state.outstanding, fine: state.fineAmount }] : [];
  });
}

export const dueTotal = (dues: EarlierDue[]) => dues.reduce((sum, d) => sum + d.outstanding + d.fine, 0);

export interface OwnerBill {
  name: string;
  title: string;
  project: string;
  dueDate: string;
  flats: { unitNumber: string; sizeSqft: number; amount: number }[];
  /** Parking billed to this owner: whatever of the bill is not a flat's. */
  parking: number;
  /** Still unpaid on this bill. */
  now: number;
  /** Late fine on this bill, once its last date has passed. */
  fine: number;
  dues: EarlierDue[];
}

export function ownerMessage(b: OwnerBill): string {
  const lines = [`প্রিয় ${b.name},`, `${b.title}${b.project ? ` (${b.project})` : ""} — ${formatDate(new Date(b.dueDate))} তারিখের মধ্যে দিতে হবে।`, ""];
  for (const f of b.flats) lines.push(`Flat ${f.unitNumber} (${f.sizeSqft} sqft): ${formatBDT(f.amount)}`);
  if (b.parking > 0) lines.push(`Parking: ${formatBDT(b.parking)}`);
  const billed = b.flats.reduce((s, f) => s + f.amount, 0) + b.parking;
  lines.push(`এবারের মোট: ${formatBDT(billed)}`);
  if (b.now !== billed) lines.push(`এবারের এখনো বাকি: ${formatBDT(b.now)}`);
  if (b.dues.length > 0) {
    lines.push("", "আগের বাকি:");
    for (const d of b.dues) lines.push(`${d.title}: ${formatBDT(d.outstanding)}${d.fine > 0 ? ` + জরিমানা ${formatBDT(d.fine)}` : ""}`);
  }
  if (b.fine > 0) lines.push(`এবারের জরিমানা: ${formatBDT(b.fine)}`);
  const toPay = b.now + b.fine + dueTotal(b.dues);
  lines.push("", toPay > 0 ? `সব মিলিয়ে দিতে হবে: ${formatBDT(toPay)}` : "আপনার সব টাকা পরিশোধ হয়েছে।", "ধন্যবাদ — Shopno Bilash Properties");
  return lines.join("\n");
}
