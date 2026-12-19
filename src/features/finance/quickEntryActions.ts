"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { canAccessProject } from "@/lib/projectScope";
import { recordAuditEvent } from "@/features/audit/repository";
import { projectExpenseRepository } from "@/features/finance/repository";
import { contractorPaymentRepository, contractorRepository } from "@/features/contractors/repository";
import { materialCategoryRepository, materialRepository, purchaseRepository, purchaseReceiptRepository, vendorRepository } from "@/features/procurement/repository";
import { projectRepository } from "@/features/projects/repository";
import type { TransactionPaymentMethod } from "@/types/finance/base";

/**
 * The "Daily khata" quick-entry actions: the shortest possible way to write down a day's money. Each one writes exactly the same
 * record the long forms do (ProjectExpense / Purchase / ContractorPayment), so every total, report and Simba's briefing agree.
 */

export type QuickResult = { ok: true; id: string; label: string; amount: number; kind: QuickKind } | { ok: false; error: string };
export type QuickKind = "expense" | "material" | "contractor";

const METHODS: TransactionPaymentMethod[] = ["cash", "bank-transfer", "cheque", "bkash", "nagad", "rocket", "card", "other"];

interface Common {
  projectId: string;
  date: string;
  method: string;
  note?: string;
}

type Guarded = { error: string; user?: undefined } | { user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>; error?: undefined };

async function guard(permission: "finance.manage" | "procurement.manage" | "construction.manage", c: Common): Promise<Guarded> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in again." } as const;
  if (!hasPermission(user.role, permission)) return { error: "Your role cannot record this." } as const;
  if (!c.projectId) return { error: "Choose a project." } as const;
  const project = await projectRepository.findById(c.projectId);
  if (!project) return { error: "That project no longer exists." } as const;
  if (!canAccessProject(user, c.projectId)) return { error: "You are not assigned to that project." } as const;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date)) return { error: "Pick a date." } as const;
  return { user } as const;
}

const positive = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

function method(value: string): TransactionPaymentMethod | undefined {
  return (METHODS as string[]).includes(value) ? (value as TransactionPaymentMethod) : undefined;
}

function refresh(projectId: string) {
  for (const p of ["/admin/daily", "/admin/finance/expenses", "/admin/money-page", "/admin/procurement/purchases", "/admin/construction", `/admin/projects/${projectId}/finance`, `/admin/projects/${projectId}/expenses`]) revalidatePath(p);
}

/** A daily cost: labour, transport, food, anything. Description is optional â€” the category stands in for it. */
export async function quickAddExpense(input: Common & { amount: number | string; category: string; description?: string; vendorId?: string }): Promise<QuickResult> {
  const g = await guard("finance.manage", input);
  if (g.error !== undefined) return { ok: false, error: g.error };
  const amount = positive(input.amount);
  if (!amount) return { ok: false, error: "Enter the amount." };
  const category = input.category.trim();
  if (!category) return { ok: false, error: "Pick what it was for." };
  const description = (input.description?.trim() || input.note?.trim() || category).slice(0, 200);

  const id = randomUUID();
  const now = new Date().toISOString();
  await projectExpenseRepository.create({
    id,
    date: input.date,
    amount: { amount, currency: "BDT" },
    category,
    projectId: input.projectId,
    description: description.length >= 3 ? description : `${category} ${description}`,
    vendorId: input.vendorId || undefined,
    paymentMethod: method(input.method),
    createdAt: now,
    updatedAt: now,
    createdBy: g.user.id,
  });
  await recordAuditEvent({ actorUserId: g.user.id, action: "expense.create", entityType: "ProjectExpense", entityId: id, projectId: input.projectId });
  refresh(input.projectId);
  return { ok: true, id, kind: "expense", label: category, amount };
}

/**
 * A material bought. Either pick an existing material/supplier or just type a new name â€” it is created on the spot.
 * Give the quantity and the rate, or the quantity and the total (the rate is worked out).
 */
export async function quickAddMaterial(
  input: Common & {
    materialId?: string;
    newMaterial?: { name: string; unit: string };
    supplierId?: string;
    newSupplier?: string;
    quantity: number | string;
    unitPrice?: number | string;
    total?: number | string;
    paid: boolean;
  },
): Promise<QuickResult> {
  const g = await guard("procurement.manage", input);
  if (g.error !== undefined) return { ok: false, error: g.error };
  const quantity = positive(input.quantity);
  if (!quantity) return { ok: false, error: "Enter the quantity." };
  let unitPrice = positive(input.unitPrice);
  const total = positive(input.total);
  if (!unitPrice && total) unitPrice = Math.round((total / quantity) * 10000) / 10000;
  if (!unitPrice) return { ok: false, error: "Enter the rate or the total taka." };
  const finalTotal = total ?? Math.round(quantity * unitPrice * 100) / 100;

  const now = new Date().toISOString();
  const by = g.user.id;

  // Material: existing, or created now.
  let materialId = input.materialId?.trim() ?? "";
  let materialName = "";
  let unit = "";
  if (!materialId) {
    const name = input.newMaterial?.name.trim();
    if (!name) return { ok: false, error: "Choose a material or type its name." };
    const existing = (await materialRepository.list()).find((m) => m.name.trim().toLowerCase() === name.toLowerCase());
    if (existing) {
      materialId = existing.id;
    } else {
      const categories = await materialCategoryRepository.list();
      let category = categories.find((c) => c.name.trim().toLowerCase() === "general");
      if (!category) {
        category = { id: randomUUID(), name: "General", description: "Created by the Daily khata for quick entries.", status: "active", createdAt: now, updatedAt: now };
        await materialCategoryRepository.create(category);
      }
      materialId = randomUUID();
      await materialRepository.create({
        id: materialId,
        name,
        categoryId: category.id,
        unit: (input.newMaterial?.unit || "pcs").trim() || "pcs",
        status: "active",
        createdAt: now,
        updatedAt: now,
        createdBy: by,
      });
      await recordAuditEvent({ actorUserId: by, action: "material.create", entityType: "Material", entityId: materialId });
    }
  }
  const material = await materialRepository.findById(materialId);
  if (!material) return { ok: false, error: "That material no longer exists." };
  materialName = material.name;
  unit = material.unit;

  // Supplier: existing, or created now.
  let vendorId = input.supplierId?.trim() ?? "";
  if (!vendorId) {
    const name = input.newSupplier?.trim();
    if (!name) return { ok: false, error: "Choose a supplier or type the shop's name." };
    const existing = (await vendorRepository.list()).find((v) => v.name.trim().toLowerCase() === name.toLowerCase());
    if (existing) vendorId = existing.id;
    else {
      vendorId = randomUUID();
      await vendorRepository.create({ id: vendorId, name, phone: "", categories: [], status: "active", createdAt: now, updatedAt: now, createdBy: by });
      await recordAuditEvent({ actorUserId: by, action: "vendor.create", entityType: "Vendor", entityId: vendorId });
    }
  } else if (!(await vendorRepository.findById(vendorId))) return { ok: false, error: "That supplier no longer exists." };

  const id = randomUUID();
  await purchaseRepository.create({
    id,
    projectId: input.projectId,
    vendorId,
    materialId,
    quantity,
    unit,
    unitPrice: { amount: unitPrice, currency: "BDT" },
    total: { amount: finalTotal, currency: "BDT" },
    purchaseDate: input.date,
    paymentStatus: input.paid ? "paid" : "unpaid",
    paymentMethod: input.paid ? method(input.method) : undefined,
    status: "ordered",
    notes: input.note?.trim() || undefined,
    attachmentDocumentIds: [],
    createdAt: now,
    updatedAt: now,
    createdBy: by,
  });
  await recordAuditEvent({ actorUserId: by, action: "purchase.create", entityType: "Purchase", entityId: id, projectId: input.projectId });
  refresh(input.projectId);
  return { ok: true, id, kind: "material", label: `${quantity} ${unit} ${materialName}`, amount: finalTotal };
}

/** Money given to a contractor / labour team. */
export async function quickAddContractorPayment(input: Common & { amount: number | string; contractorId?: string; newContractor?: string }): Promise<QuickResult> {
  const g = await guard("construction.manage", input);
  if (g.error !== undefined) return { ok: false, error: g.error };
  const amount = positive(input.amount);
  if (!amount) return { ok: false, error: "Enter the amount." };
  const now = new Date().toISOString();

  let contractorId = input.contractorId?.trim() ?? "";
  let name = "";
  if (!contractorId) {
    name = input.newContractor?.trim() ?? "";
    if (!name) return { ok: false, error: "Choose who was paid, or type the name." };
    const existing = (await contractorRepository.list()).find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
    if (existing) contractorId = existing.id;
    else {
      contractorId = randomUUID();
      await contractorRepository.create({ id: contractorId, name, phone: "", status: "active", createdAt: now, updatedAt: now, createdBy: g.user.id });
      await recordAuditEvent({ actorUserId: g.user.id, action: "contractor.create", entityType: "Contractor", entityId: contractorId });
    }
  }
  const contractor = await contractorRepository.findById(contractorId);
  if (!contractor) return { ok: false, error: "That contractor no longer exists." };

  const id = randomUUID();
  await contractorPaymentRepository.create({
    id,
    projectId: input.projectId,
    contractorId,
    amount: { amount, currency: "BDT" },
    date: input.date,
    notes: input.note?.trim() || undefined,
    paymentMethod: method(input.method),
    createdAt: now,
    updatedAt: now,
    createdBy: g.user.id,
  });
  await recordAuditEvent({ actorUserId: g.user.id, action: "contractorPayment.create", entityType: "ContractorPayment", entityId: id, projectId: input.projectId });
  refresh(input.projectId);
  return { ok: true, id, kind: "contractor", label: contractor.name, amount };
}

/** Take back an entry made by mistake. Material purchases that already have goods received against them are kept (cancel those on the purchase page). */
export async function quickUndo(kind: QuickKind, id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const need = kind === "expense" ? "finance.manage" : kind === "material" ? "procurement.manage" : "construction.manage";
  if (!hasPermission(user.role, need)) return { ok: false, error: "Your role cannot do that." };

  if (kind === "expense") {
    const row = await projectExpenseRepository.findById(id);
    if (!row) return { ok: true };
    if (!canAccessProject(user, row.projectId)) return { ok: false, error: "Not your project." };
    await projectExpenseRepository.remove(id);
    await recordAuditEvent({ actorUserId: user.id, action: "expense.delete", entityType: "ProjectExpense", entityId: id, projectId: row.projectId });
    refresh(row.projectId);
  } else if (kind === "material") {
    const row = await purchaseRepository.findById(id);
    if (!row) return { ok: true };
    if (!canAccessProject(user, row.projectId)) return { ok: false, error: "Not your project." };
    if ((await purchaseReceiptRepository.list()).some((r) => r.purchaseId === id)) return { ok: false, error: "Goods were already received against this â€” cancel it from the purchase page instead." };
    await purchaseRepository.remove(id);
    await recordAuditEvent({ actorUserId: user.id, action: "purchase.delete", entityType: "Purchase", entityId: id, projectId: row.projectId });
    refresh(row.projectId);
  } else {
    const row = await contractorPaymentRepository.findById(id);
    if (!row) return { ok: true };
    if (!canAccessProject(user, row.projectId)) return { ok: false, error: "Not your project." };
    await contractorPaymentRepository.remove(id);
    await recordAuditEvent({ actorUserId: user.id, action: "contractorPayment.delete", entityType: "ContractorPayment", entityId: id, projectId: row.projectId });
    refresh(row.projectId);
  }
  return { ok: true };
}
