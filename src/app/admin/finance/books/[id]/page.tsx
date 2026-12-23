import { notFound } from "next/navigation";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ReportSheet } from "@/components/admin/accounting/Letterhead";
import { verificationCode } from "@/features/accounting/code";
import { loadLetterhead } from "@/features/statements/builders";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import { PrintButton, T } from "@/components/admin/accounting/T";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { cancelVoucher, restoreVoucher } from "@/features/accounting/actions";
import { VOUCHER_RULES } from "@/features/accounting/chart";
import { chartOfAccounts } from "@/features/accounting/engine";
import { voucherRepository } from "@/features/accounting/repository";
import { cashAccountRepository } from "@/features/finance/repository";
import { getCurrentUser } from "@/lib/auth";
import { formatBDT } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { getVisibleProjectIds } from "@/lib/projectScope";

export default async function VoucherPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "finance.view") || getVisibleProjectIds(user) !== "all") {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view vouchers." />
      </div>
    );
  }
  const { id } = await params;
  const voucher = await voucherRepository.findById(id).catch(() => null);
  if (!voucher) notFound();
  const accounts = new Map(chartOfAccounts(await cashAccountRepository.list()).map((a) => [a.id, a.name]));
  const [letterhead, settings] = await Promise.all([loadLetterhead(), companySettingsRepository.findById(COMPANY_SETTINGS_ID)]);
  const rows = [
    { side: { en: "Debit", bn: "ডেবিট" }, account: voucher.debitAccount },
    { side: { en: "Credit", bn: "ক্রেডিট" }, account: voucher.creditAccount },
  ];

  return (
    <>
      <AdminPageHeader
        title={voucher.number}
        breadcrumbs={[{ label: "Accounting books", href: "/admin/finance/books", localize: true }, { label: voucher.number }]}
      />
      <div className="max-w-3xl p-4 sm:p-6">
        <ReportSheet
          company={{ ...letterhead, phone: letterhead.phone || settings?.whatsapp }}
          code={verificationCode([voucher.number, voucher.date, voucher.amount.amount, voucher.debitAccount, voucher.creditAccount, voucher.cancelled ?? false])}
          printedOn={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })}
          title={<T {...VOUCHER_RULES[voucher.type].label} />}
          period={<>{voucher.number} · {voucher.date}</>}
        >
          {voucher.cancelled && <p className="text-error mt-2 font-semibold"><T en="CANCELLED" bn="বাতিল" /></p>}
          <table className="mt-4 w-full text-sm">
            <tbody>
              {rows.map((r) => (
                <tr key={r.side.en} className="border-border border-t">
                  <td className="py-2 pr-3 font-medium"><T {...r.side} /></td>
                  <td className="py-2"><T {...(accounts.get(r.account) ?? { en: r.account, bn: r.account })} /></td>
                  <td className="py-2 text-right tabular-nums">{formatBDT(voucher.amount.amount, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {voucher.payee && <p className="mt-4 text-sm"><T en="Name" bn="নাম" />: {voucher.payee}</p>}
          {voucher.note && <p className="text-sm"><T en="Details" bn="বিবরণ" />: {voucher.note}</p>}
        </ReportSheet>
        <div className="mt-4 flex flex-wrap items-center gap-3 print:hidden">
          <PrintButton />
          <Link href="/admin/finance/books/new" className="bg-accent text-accent-foreground flex h-10 items-center rounded-full px-4 text-sm font-semibold"><T en="Another voucher" bn="আরেকটি ভাউচার" /></Link>
          {hasPermission(user.role, "finance.manage") && (
            <Link href={`/admin/finance/books/${voucher.id}/edit`} className="border-border-strong flex h-10 items-center rounded-full border px-4 text-sm font-semibold"><T en="Edit" bn="সম্পাদনা" /></Link>
          )}
          {voucher.cancelled && hasPermission(user.role, "finance.manage") && (
            <form action={restoreVoucher}>
              <input type="hidden" name="id" value={voucher.id} />
              <button type="submit" className="border-border-strong h-10 rounded-full border px-4 text-sm font-semibold"><T en="Restore" bn="ফিরিয়ে আনুন" /></button>
            </form>
          )}
          {!voucher.cancelled && hasPermission(user.role, "finance.manage") && (
            <details className="text-sm">
              <summary className="text-error cursor-pointer font-semibold"><T en="Cancel this voucher" bn="ভাউচারটি বাতিল করুন" /></summary>
              <form action={cancelVoucher} className="mt-2">
                <input type="hidden" name="id" value={voucher.id} />
                <button type="submit" className="border-error text-error rounded-full border px-4 py-2 font-semibold"><T en="Yes, cancel it" bn="হ্যাঁ, বাতিল করুন" /></button>
              </form>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
