import "server-only";
import { voucherRepository } from "./repository";
import { cashAccountRepository, customerPaymentRepository, financialAdjustmentRepository, projectExpenseRepository } from "@/features/finance/repository";
import { contractorPaymentRepository, contractorRepository } from "@/features/contractors/repository";
import { contributionPaymentRepository } from "@/features/costAllocations/repository";
import { materialRepository, purchaseRepository, vendorRepository } from "@/features/procurement/repository";
import { bookingRepository } from "@/features/sales/repository";
import { customerRepository } from "@/features/customers/repository";
import type { BookSources } from "./engine";

export async function loadBooks(): Promise<BookSources & { vouchersReady: boolean; materialNames: Map<string, string> }> {
  // Before the database migration has been run the voucher table does not exist; the books still work from everything else.
  let vouchersReady = true;
  const [vouchers, customerPayments, contributionPayments, expenses, contractorPayments, purchases, adjustments, accounts, customers, vendors, contractors, bookings, materials] = await Promise.all([
    voucherRepository.list().catch(() => {
      vouchersReady = false;
      return [];
    }),
    customerPaymentRepository.list(),
    contributionPaymentRepository.list(),
    projectExpenseRepository.list(),
    contractorPaymentRepository.list(),
    purchaseRepository.list(),
    financialAdjustmentRepository.list(),
    cashAccountRepository.list(),
    customerRepository.list(),
    vendorRepository.list(),
    contractorRepository.list(),
    bookingRepository.list(),
    materialRepository.list(),
  ]);
  return {
    vouchersReady,
    bookings,
    materialNames: new Map(materials.map((m) => [m.id, m.name])),
    vouchers,
    customerPayments,
    contributionPayments,
    expenses,
    contractorPayments,
    purchases,
    adjustments,
    accounts,
    customerNames: new Map(customers.map((c) => [c.id, c.name])),
    vendorNames: new Map(vendors.map((v) => [v.id, v.name])),
    contractorNames: new Map(contractors.map((c) => [c.id, c.name])),
  };
}
