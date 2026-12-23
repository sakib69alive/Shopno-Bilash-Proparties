import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { T } from "@/components/admin/accounting/T";
import { VoucherForm } from "@/components/admin/accounting/VoucherForm";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { chartOfAccounts } from "@/features/accounting/engine";
import { loadBooks } from "@/features/accounting/data";
import { notFound } from "next/navigation";
import { paidAtPurchase } from "@/lib/purchasePaid";
import { getCurrentUser } from "@/lib/auth";
import { formatBDT } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { getVisibleProjectIds } from "@/lib/projectScope";

export default async function EditVoucherPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "finance.manage") || getVisibleProjectIds(user) !== "all") {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to edit vouchers." />
      </div>
    );
  }
  const src = await loadBooks();
  const { id } = await params;
  const voucher = src.vouchers.find((v) => v.id === id);
  if (!voucher) notFound();
  const settled = new Map<string, number>();
  for (const v of src.vouchers) if (v.purchaseId && !v.cancelled && v.id !== id) settled.set(v.purchaseId, (settled.get(v.purchaseId) ?? 0) + v.amount.amount);
  const purchases = src.purchases
    .filter((p) => p.status !== "cancelled")
    .map((p) => ({ p, due: Math.round((p.total.amount - paidAtPurchase(p, settled.has(p.id) || p.id === voucher.purchaseId) - (settled.get(p.id) ?? 0)) * 100) / 100 }))
    .filter((x) => x.due > 0)
    .map(({ p, due }) => ({ id: p.id, due, label: `${src.vendorNames.get(p.vendorId) ?? "?"} · ${(p.purchaseDate ?? p.createdAt).slice(0, 10)}${p.invoiceNumber ? ` · ${p.invoiceNumber}` : ""} · ${formatBDT(due)}` }));

  return (
    <>
      <AdminPageHeader
        title={<T en="Edit voucher" bn="ভাউচার সম্পাদনা" />}
        description={<T en="Office costs, salaries, bank deposits and withdrawals, capital, loans and any journal entry." bn="অফিস খরচ, বেতন, ব্যাংকে জমা ও উত্তোলন, মূলধন, ঋণ এবং যেকোনো জাবেদা।" />}
        breadcrumbs={[{ label: "Accounting books", href: "/admin/finance/books", localize: true }, { label: voucher.number }]}
      />
      <div className="p-4 sm:p-6">
        {src.vouchersReady ? (
          <VoucherForm
            editing={{ id, type: voucher.type, values: { date: voucher.date, amount: String(voucher.amount.amount), debit: voucher.debitAccount, credit: voucher.creditAccount, payee: voucher.payee ?? "", note: voucher.note ?? "", purchaseId: voucher.purchaseId ?? "" } }}
            accounts={chartOfAccounts(src.accounts)} purchases={purchases} today={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })} />
        ) : (
          <p className="text-error text-sm">
            <T en="The voucher table is not set up yet. Run the database migration first." bn="ভাউচারের table এখনো তৈরি হয়নি। আগে database migration চালাতে হবে।" />
          </p>
        )}
      </div>
    </>
  );
}
