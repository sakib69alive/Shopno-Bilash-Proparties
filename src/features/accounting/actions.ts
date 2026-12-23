"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getVisibleProjectIds } from "@/lib/projectScope";
import { recordAuditEvent } from "@/features/audit/repository";
import { cashAccountRepository } from "@/features/finance/repository";
import { purchaseRepository } from "@/features/procurement/repository";
import { paidAtPurchase } from "@/lib/purchasePaid";
import { voucherRepository } from "./repository";
import { accountsFor, VOUCHER_RULES, VOUCHER_TYPES, type VoucherType } from "./chart";
import { chartOfAccounts } from "./engine";

export interface VoucherFormState {
  error?: string;
}

/** The books cover the whole company, so someone limited to certain projects may not change or read them. */
async function requireBookkeeper() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "finance.manage") || getVisibleProjectIds(user) !== "all") throw new Error("Forbidden");
  return user;
}

/** Checks the form; `editingId` leaves that voucher out of the "already paid" sum. */
async function parseVoucher(formData: FormData, editingId?: string) {
  const text = (key: string) => String(formData.get(key) ?? "").trim();

  const type = text("type") as VoucherType;
  if (!VOUCHER_TYPES.includes(type)) return { error: "Choose what kind of entry this is. / কী ধরনের লেনদেন তা বাছুন।" };
  const rule = VOUCHER_RULES[type];

  const date = text("date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { error: "Choose a date. / তারিখ দিন।" };
  const amount = Math.round(Number(text("amount")) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) return { error: "Enter an amount above zero. / শূন্যের বেশি টাকার অঙ্ক দিন।" };

  const accounts = chartOfAccounts(await cashAccountRepository.list());
  // A side with only one possible account is not shown in the form.
  const pick = (side: "debit" | "credit") => {
    const allowed = accountsFor(rule[side], accounts);
    return allowed.length === 1 ? allowed[0].id : allowed.find((x) => x.id === text(side))?.id;
  };
  const debitAccount = pick("debit");
  const creditAccount = pick("credit");
  if (!debitAccount || !creditAccount) return { error: "Choose both accounts. / দুটি হিসাবই বাছুন।" };
  if (debitAccount === creditAccount) return { error: "The two accounts must be different. / দুটি হিসাব আলাদা হতে হবে।" };

  const existing = await voucherRepository.list().catch(() => null);
  if (!existing) return { error: "The voucher table is not set up yet: run the database migration first. / আগে database migration চালাতে হবে।" };

  let purchaseId: string | undefined;
  if (type === "supplier") {
    const purchase = await purchaseRepository.findById(text("purchaseId"));
    if (!purchase || purchase.status === "cancelled") return { error: "Choose the purchase being paid. / কোন কেনার টাকা দিচ্ছেন তা বাছুন।" };
    const settled = existing.filter((v) => !v.cancelled && v.id !== editingId && v.purchaseId === purchase.id).reduce((s, v) => s + v.amount.amount, 0);
    const hasVoucher = existing.some((v) => !v.cancelled && v.purchaseId === purchase.id);
    const due = Math.round((purchase.total.amount - paidAtPurchase(purchase, hasVoucher) - settled) * 100) / 100;
    if (due <= 0) return { error: "That purchase is already marked as paid. / এই কেনার টাকা আগেই পরিশোধ দেখানো আছে।" };
    if (amount > due) return { error: `Only ${due} is still unpaid on that purchase. / এই কেনায় বাকি আছে মাত্র ${due} টাকা।` };
    purchaseId = purchase.id;
  }

  const fields = {
    type,
    date,
    amount: { amount, currency: "BDT" as const },
    debitAccount,
    creditAccount,
    payee: text("payee").slice(0, 120) || undefined,
    note: text("note").slice(0, 300) || undefined,
    purchaseId,
  };
  return { fields, existing, rule, accounts };
}

export async function createVoucher(_prev: VoucherFormState, formData: FormData): Promise<VoucherFormState> {
  const user = await requireBookkeeper();
  const parsed = await parseVoucher(formData);
  if ("error" in parsed) return { error: parsed.error };
  const { fields, existing, rule, accounts } = parsed;
  const { type, date } = fields;

  const prefix = type === "journal" ? "JV" : type === "transfer" ? "CV" : accountsFor(rule.debit, accounts).every((x) => x.money) ? "RV" : "PV";
  const year = date.slice(0, 4);
  // Cancelled vouchers stay, so the count never reuses a number.
  const serial = existing.filter((v) => v.number.startsWith(`${prefix}-${year}-`)).length + 1;
  const id = randomUUID();
  const now = new Date().toISOString();
  await voucherRepository.create({ id, number: `${prefix}-${year}-${String(serial).padStart(4, "0")}`, ...fields, createdAt: now, updatedAt: now, createdBy: user.id });
  await recordAuditEvent({ actorUserId: user.id, action: "voucher.create", entityType: "Voucher", entityId: id });

  revalidatePath("/admin/finance/books");
  redirect(`/admin/finance/books/${id}`);
}

/** The number stays the same, so a printed copy can still be matched to the record. */
export async function updateVoucher(_prev: VoucherFormState, formData: FormData): Promise<VoucherFormState> {
  const user = await requireBookkeeper();
  const id = String(formData.get("id") ?? "");
  if (!(await voucherRepository.findById(id))) return { error: "That voucher no longer exists. / ভাউচারটি আর নেই।" };
  const parsed = await parseVoucher(formData, id);
  if ("error" in parsed) return { error: parsed.error };
  await voucherRepository.update(id, { ...parsed.fields, updatedBy: user.id, updatedAt: new Date().toISOString() });
  await recordAuditEvent({ actorUserId: user.id, action: "voucher.update", entityType: "Voucher", entityId: id });
  revalidatePath("/admin/finance/books");
  redirect(`/admin/finance/books/${id}`);
}

/** Vouchers are cancelled, not deleted: the number and the record stay for audit. */
export async function cancelVoucher(formData: FormData): Promise<void> {
  const user = await requireBookkeeper();
  const id = String(formData.get("id") ?? "");
  if (!(await voucherRepository.findById(id))) return;
  await voucherRepository.update(id, { cancelled: true, updatedBy: user.id, updatedAt: new Date().toISOString() });
  await recordAuditEvent({ actorUserId: user.id, action: "voucher.cancel", entityType: "Voucher", entityId: id });
  revalidatePath("/admin/finance/books");
  revalidatePath(`/admin/finance/books/${id}`);
}

export async function restoreVoucher(formData: FormData): Promise<void> {
  const user = await requireBookkeeper();
  const id = String(formData.get("id") ?? "");
  const voucher = await voucherRepository.findById(id);
  if (!voucher?.cancelled) return;
  if (voucher.purchaseId) {
    // Another voucher may have paid the same purchase since this one was cancelled.
    const purchase = await purchaseRepository.findById(voucher.purchaseId);
    const settled = (await voucherRepository.list()).filter((v) => !v.cancelled && v.purchaseId === voucher.purchaseId).reduce((t, v) => t + v.amount.amount, 0);
    if (!purchase || settled + voucher.amount.amount > purchase.total.amount - paidAtPurchase(purchase, true) + 0.001) return;
  }
  await voucherRepository.update(id, { cancelled: false, updatedBy: user.id, updatedAt: new Date().toISOString() });
  await recordAuditEvent({ actorUserId: user.id, action: "voucher.restore", entityType: "Voucher", entityId: id });
  revalidatePath("/admin/finance/books");
  revalidatePath(`/admin/finance/books/${id}`);
}
