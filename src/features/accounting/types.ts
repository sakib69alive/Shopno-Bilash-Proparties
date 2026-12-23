import type { AuditFields, ID, Money } from "@/types/common";
import type { VoucherType } from "./chart";

/** A hand-entered transaction: one debit and one credit of the same amount. Cancelled, never deleted. */
export interface Voucher extends AuditFields {
  id: ID;
  number: string;
  type: VoucherType;
  date: string;
  amount: Money;
  debitAccount: string;
  creditAccount: string;
  payee?: string;
  note?: string;
  /** Set on supplier payments: the purchase being paid. */
  purchaseId?: ID;
  cancelled?: boolean;
}
