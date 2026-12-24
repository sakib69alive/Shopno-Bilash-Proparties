"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { recordAuditEvent } from "@/features/audit/repository";
import { installmentRepository, saleRepository } from "@/features/sales/repository";
import { buildPlan } from "@/lib/installmentPlan";
import { canAccessProject } from "@/lib/projectScope";
import { installmentsOfSale } from "@/lib/salePayments";
import type { InstallmentStatus } from "@/types/sales";

export interface InstallmentFormState {
  error?: string;
}

const INSTALLMENT_STATUSES: InstallmentStatus[] = ["pending", "due-soon", "paid", "overdue"];

function isInstallmentStatus(value: string): value is InstallmentStatus {
  return (INSTALLMENT_STATUSES as string[]).includes(value);
}

async function requireSalesPermission(permission: "sales.create" | "sales.update" | "sales.delete") {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not authenticated");
  if (!hasPermission(user.role, permission)) throw new Error("Forbidden");
  return user;
}

function parseInstallmentFields(formData: FormData) {
  const saleId = String(formData.get("saleId") ?? "").trim();
  // A sale is the contract here: when one is chosen it fills the contract reference.
  const contractId = saleId || String(formData.get("contractId") ?? "").trim();
  const installmentNumberRaw = String(formData.get("installmentNumber") ?? "");
  const dueDate = String(formData.get("dueDate") ?? "").trim();
  const amountRaw = String(formData.get("amount") ?? "");
  const status = String(formData.get("status") ?? "");
  const paidDate = String(formData.get("paidDate") ?? "").trim();

  if (!contractId) return { error: "Choose which flat sale this installment is for." } as const;
  const installmentNumber = Number(installmentNumberRaw);
  if (!Number.isInteger(installmentNumber) || installmentNumber < 1) return { error: "Enter a valid installment number." } as const;
  if (!dueDate) return { error: "Enter a due date." } as const;
  if (!isInstallmentStatus(status)) return { error: "Choose a valid status." } as const;

  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter a valid amount." } as const;

  return {
    fields: { saleId: saleId || undefined, contractId, installmentNumber, dueDate, amount, status, paidDate: paidDate || undefined },
  } as const;
}

export async function createInstallment(
  _prevState: InstallmentFormState,
  formData: FormData,
): Promise<InstallmentFormState> {
  const user = await requireSalesPermission("sales.create");

  const parsed = parseInstallmentFields(formData);
  if ("error" in parsed) return { error: parsed.error };
  const { fields } = parsed;
  if (fields.saleId && !(await saleRepository.findById(fields.saleId))) return { error: "That sale no longer exists." };

  const id = randomUUID();
  const now = new Date().toISOString();

  await installmentRepository.create({
    id,
    saleId: fields.saleId,
    contractId: fields.contractId,
    installmentNumber: fields.installmentNumber,
    dueDate: fields.dueDate,
    amount: { amount: fields.amount, currency: "BDT" },
    status: fields.status,
    paidDate: fields.paidDate,
    createdAt: now,
    updatedAt: now,
    createdBy: user.id,
  });

  await recordAuditEvent({ actorUserId: user.id, action: "installment.create", entityType: "Installment", entityId: id });

  revalidatePath("/admin/sales/installments");
  if (fields.saleId) revalidatePath(`/admin/sales/${fields.saleId}`);
  revalidatePath("/portal", "layout");
  redirect(fields.saleId ? `/admin/sales/${fields.saleId}` : "/admin/sales/installments");
}

/** A sale's whole schedule in one go. Refused when it already has installments, so nothing is ever doubled. */
export async function createInstallmentPlan(saleId: string, _prevState: InstallmentFormState, formData: FormData): Promise<InstallmentFormState> {
  const user = await requireSalesPermission("sales.create");
  const sale = await saleRepository.findById(saleId);
  if (!sale || !canAccessProject(user, sale.projectId)) return { error: "That sale no longer exists." };
  if (installmentsOfSale(await installmentRepository.list(), saleId).length) return { error: "This sale already has installments." };

  const number = (name: string) => Number(formData.get(name) || 0);
  const plan = buildPlan({
    total: number("total"),
    downPayment: number("downPayment"),
    downDate: String(formData.get("downDate") ?? ""),
    count: number("count"),
    firstDate: String(formData.get("firstDate") ?? ""),
    everyMonths: number("everyMonths"),
  });
  if ("error" in plan) return { error: plan.error };

  const now = new Date().toISOString();
  for (const row of plan.rows) {
    await installmentRepository.create({
      id: randomUUID(),
      saleId,
      contractId: saleId,
      installmentNumber: row.number,
      dueDate: row.dueDate,
      amount: { amount: row.amount, currency: "BDT" },
      status: "pending",
      createdAt: now,
      updatedAt: now,
      createdBy: user.id,
    });
  }
  await recordAuditEvent({ actorUserId: user.id, action: "installment.plan.create", entityType: "Sale", entityId: saleId, newValue: { installments: plan.rows.length } });

  revalidatePath("/admin/sales/installments");
  revalidatePath(`/admin/sales/${saleId}`);
  revalidatePath("/portal", "layout");
  return {};
}

/** Takes a whole schedule away again. Not offered once any installment was marked paid by hand. */
export async function removeInstallmentPlan(saleId: string): Promise<void> {
  const user = await requireSalesPermission("sales.delete");
  const sale = await saleRepository.findById(saleId);
  if (!sale || !canAccessProject(user, sale.projectId)) return;
  const rows = installmentsOfSale(await installmentRepository.list(), saleId);
  if (rows.some((i) => i.status === "paid" || i.paidDate)) return;
  for (const row of rows) await installmentRepository.remove(row.id);
  await recordAuditEvent({ actorUserId: user.id, action: "installment.plan.delete", entityType: "Sale", entityId: saleId, newValue: { installments: rows.length } });

  revalidatePath("/admin/sales/installments");
  revalidatePath(`/admin/sales/${saleId}`);
  revalidatePath("/portal", "layout");
}

export async function updateInstallment(
  id: string,
  _prevState: InstallmentFormState,
  formData: FormData,
): Promise<InstallmentFormState> {
  const user = await requireSalesPermission("sales.update");

  const parsed = parseInstallmentFields(formData);
  if ("error" in parsed) return { error: parsed.error };
  const { fields } = parsed;

  const existing = await installmentRepository.findById(id);
  if (!existing) return { error: "This installment no longer exists." };

  const updated = await installmentRepository.update(id, {
    saleId: fields.saleId,
    contractId: fields.contractId,
    installmentNumber: fields.installmentNumber,
    dueDate: fields.dueDate,
    amount: { amount: fields.amount, currency: "BDT" },
    status: fields.status,
    paidDate: fields.paidDate,
    updatedBy: user.id,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) return { error: "This installment no longer exists." };

  await recordAuditEvent({ actorUserId: user.id, action: "installment.update", entityType: "Installment", entityId: id });

  revalidatePath("/admin/sales/installments");
  revalidatePath(`/admin/sales/installments/${id}`);
  revalidatePath("/portal", "layout");
  redirect(`/admin/sales/installments/${id}`);
}

export async function deleteInstallment(id: string): Promise<void> {
  const user = await requireSalesPermission("sales.delete");

  const existing = await installmentRepository.findById(id);
  if (!existing) return;

  await installmentRepository.remove(id);

  await recordAuditEvent({ actorUserId: user.id, action: "installment.delete", entityType: "Installment", entityId: id });

  revalidatePath("/admin/sales/installments");
}
