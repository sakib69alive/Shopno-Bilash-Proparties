import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { T } from "@/components/admin/accounting/T";
import { buttonVariants } from "@/components/ui/Button";
import { bdWhatsAppNumber, whatsappHref } from "@/lib/contactLinks";
import { formatBDT, formatDate } from "@/lib/format";
import { allocateInstallments } from "@/lib/installmentStatus";
import { installmentsOfSale, paymentsForSale, summarizeSale } from "@/lib/salePayments";
import type { Customer } from "@/types/customer";
import type { CustomerPayment } from "@/types/finance/customer";
import type { Installment, Sale } from "@/types/sales";

/** What this one payment settled, worked out as of the day it was taken, and a ready thank-you message. */
export function PaymentCoverage({ payment, customer, sales, payments, installments }: { payment: CustomerPayment; customer: Customer; sales: Sale[]; payments: CustomerPayment[]; installments: Installment[] }) {
  const sale = sales.find((s) => paymentsForSale(s, sales, payments).some((p) => p.id === payment.id));
  const own = sale ? paymentsForSale(sale, sales, payments) : [];
  const upTo = own.filter((p) => p.date < payment.date || (p.date === payment.date && p.createdAt <= payment.createdAt)).reduce((sum, p) => sum + p.amount.amount, 0);
  const rows = sale ? installmentsOfSale(installments, sale.id).map((i) => ({ ...i, amount: i.amount.amount })) : [];
  const before = allocateInstallments(rows, upTo - payment.amount.amount);
  const after = allocateInstallments(rows, upTo);
  const covered = rows
    .filter((i) => after.get(i.id)!.paidAmount > before.get(i.id)!.paidAmount)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const remaining = sale ? summarizeSale(sale, sales, payments).remaining : undefined;
  const number = bdWhatsAppNumber(customer.phone);
  const message = `Dear ${customer.name}, we received ${formatBDT(payment.amount.amount)} on ${formatDate(new Date(payment.date))}.${remaining === undefined || sale?.hideFromOwner ? "" : ` Remaining for your flat: ${formatBDT(remaining)}.`} Thank you. - Shopno Bilash Properties`;

  return (
    <section className="border-border bg-surface-raised flex flex-col gap-3 rounded-lg border p-4 lg:col-span-2">
      <h2 className="text-label text-fg-subtle uppercase"><T en="What this money settled" bn="এই টাকায় যা মিটল" /></h2>
      {covered.length > 0 ? (
        <ul className="text-body-sm space-y-1">
          {covered.map((i) => {
            const share = after.get(i.id)!;
            return (
              <li key={i.id}>
                <T en={`Installment #${i.installmentNumber}`} bn={`কিস্তি #${i.installmentNumber}`} /> ({formatDate(new Date(i.dueDate))}):{" "}
                {share.remaining === 0 ? (
                  <b className="text-success"><T en="fully paid" bn="পুরো মিটল" /></b>
                ) : (
                  <b><T en={`${formatBDT(share.remaining)} still left`} bn={`আরও ${formatBDT(share.remaining)} বাকি`} /></b>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-body-sm text-fg-muted">
          {!sale ? <T en="This payment isn't linked to a flat sale, so no installment changes." bn="এই টাকা কোনো flat বিক্রির সাথে যুক্ত নয়, তাই কোনো কিস্তি বদলায়নি।" /> : <T en="No installment was waiting for this money." bn="এই টাকার জন্য কোনো কিস্তি বাকি ছিল না।" />}
        </p>
      )}
      {remaining !== undefined && sale && (
        <p className="text-body-sm">
          <T en="Remaining for the flat now" bn="flat-এর জন্য এখন বাকি" />: <b>{formatBDT(remaining)}</b>{" "}
          <Link href={`/admin/sales/${sale.id}`} className="text-accent underline"><T en="Open sale" bn="বিক্রি দেখুন" /></Link>
        </p>
      )}
      {number && (
        <div>
          <a href={whatsappHref(number, message)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <MessageCircle aria-hidden className="size-3.5" />
            <T en="Send thank-you on WhatsApp" bn="WhatsApp-এ প্রাপ্তি জানান" />
          </a>
        </div>
      )}
    </section>
  );
}
