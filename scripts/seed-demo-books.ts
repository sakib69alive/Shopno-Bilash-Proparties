/**
 * Local-only demo money records, so the accounting books have something to show.
 *
 *   npx tsx scripts/seed-demo-books.ts   (with DATABASE_URL=file:./dev.db)
 *
 * Refuses to run against anything but a SQLite file. Safe to run again: rows are upserted by id.
 */
import { PrismaClient } from "@prisma/client";
import process from "node:process";

if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
  console.error("Refusing to seed demo books: DATABASE_URL must be a local SQLite file (file:./dev.db).");
  process.exit(1);
}

const db = new PrismaClient();
const taka = (amount: number) => ({ amount, currency: "BDT" as const });
const stamp = (date: string) => ({ createdAt: `${date}T06:00:00.000Z`, updatedAt: `${date}T06:00:00.000Z`, createdBy: "seed" });
type Row = { id: string; [key: string]: unknown };
type Table = { upsert: (args: unknown) => Promise<unknown> };

async function put(model: string, rows: Row[]) {
  const table = (db as unknown as Record<string, Table>)[model];
  for (const data of rows) await table.upsert({ where: { id: data.id }, create: { id: data.id, data }, update: { data } });
}

async function main() {
  const projects = await db.project.findMany({ take: 2, orderBy: { id: "desc" } });
  const p1 = (await db.project.findUnique({ where: { id: "demo-project" } }))?.id ?? projects[0]?.id;
  const p2 = (await db.project.findUnique({ where: { id: "demo-lakeview" } }))?.id ?? p1;
  if (!p1) throw new Error("Create a project first (scripts/seed-demo.ts).");

  const bank = "demo-books-bank";
  const bkash = "demo-books-bkash";
  await put("cashAccount", [
    { id: bank, name: "City Bank current account", type: "bank", bankName: "City Bank", status: "active", ...stamp("2026-06-01") },
    { id: bkash, name: "bKash merchant", type: "mobile-banking", status: "active", ...stamp("2026-06-01") },
  ]);

  await put("vendor", [
    ["demo-books-v1", "Akij Cement Depot"],
    ["demo-books-v2", "BSRM Steel Point"],
    ["demo-books-v3", "Mirpur Sand & Bricks"],
  ].map(([id, name]) => ({ id, name, phone: "01700000000", categories: [], status: "active", ...stamp("2026-06-01") })));
  await put("materialCategory", [{ id: "demo-books-mc", name: "Building materials", status: "active", ...stamp("2026-06-01") }]);
  const materials = [["demo-books-m1", "Cement", "bag"], ["demo-books-m2", "Steel rod", "ton"], ["demo-books-m3", "Brick", "piece"]];
  await put("material", materials.map(([id, name, unit]) => ({ id, name, unit, categoryId: "demo-books-mc", status: "active", ...stamp("2026-06-01") })));

  await put("purchase", ([
    [1, "v1", "m1", 1000, 520, "2026-07-08", p1, "paid", "bank-transfer"],
    [2, "v2", "m2", 12, 92000, "2026-07-22", p1, "unpaid"],
    [3, "v3", "m3", 40000, 12, "2026-08-14", p2, "paid", "cash"],
    [4, "v1", "m1", 800, 530, "2026-09-10", p2, "unpaid"],
    [5, "v2", "m2", 6, 94000, "2026-11-05", p1, "paid", "bank-transfer"],
    [6, "v3", "m3", 20000, 13, "2026-12-02", p1, "unpaid"],
  ] as const).map(([n, v, m, quantity, rate, date, projectId, paymentStatus, paymentMethod]) => ({
    id: `demo-books-pur${n}`, projectId, vendorId: `demo-books-${v}`, materialId: `demo-books-${m}`, quantity, unit: materials.find((x) => x[0].endsWith(m))![2],
    unitPrice: taka(rate), total: taka(quantity * rate), purchaseDate: date, invoiceNumber: `INV-${200 + n}`, paymentStatus, paymentMethod, status: "ordered", attachmentDocumentIds: [], ...stamp(date),
  })));

  await put("contractor", [["demo-books-c1", "Rafiq Piling Works", "Piling"], ["demo-books-c2", "Sumon Electric", "Electrical"]].map(([id, name, specialty]) => ({ id, name, specialty, phone: "01800000000", status: "active", ...stamp("2026-06-01") })));
  await put("contractorPayment", ([
    [1, "c1", 1200000, "2026-07-15", p1], [2, "c1", 900000, "2026-08-18", p1], [3, "c2", 250000, "2026-09-20", p1], [4, "c1", 700000, "2026-10-12", p2], [5, "c2", 180000, "2026-12-10", p2],
  ] as const).map(([n, c, amount, date, projectId]) => ({ id: `demo-books-cp${n}`, projectId, contractorId: `demo-books-${c}`, amount: taka(amount), date, paymentMethod: "bank-transfer", accountId: bank, status: "verified", ...stamp(date) })));

  await put("projectExpense", ([
    [1, "Legal/Government", "Land registration fee", 850000, "2026-07-03", p1], [2, "Professional", "Architect's drawing fee", 320000, "2026-07-12", p1], [3, "Transport", "Truck hire for materials", 45000, "2026-08-16", p1],
    [4, "Utilities", "Site electricity and water", 28000, "2026-09-05", p1], [5, "Legal/Government", "RAJUK approval fee", 180000, "2026-09-25", p2], [6, "Labour", "Daily labour wages", 160000, "2026-10-28", p2],
    [7, "Equipment", "Mixer machine rent", 65000, "2026-11-18", p1], [8, "Miscellaneous", "Site guard and tea", 18000, "2026-12-15", p1],
  ] as const).map(([n, category, description, amount, date, projectId]) => ({ id: `demo-books-exp${n}`, projectId, category, description, amount: taka(amount), date, paymentMethod: "bank-transfer", accountId: bank, status: "verified", ...stamp(date) })));

  const serial: Record<string, number> = {};
  const vouchers: Row[] = [];
  const voucher = (prefix: string, type: string, date: string, amount: number, debitAccount: string, creditAccount: string, payee?: string, note?: string, purchaseId?: string) => {
    const n = (serial[prefix] = (serial[prefix] ?? 0) + 1);
    vouchers.push({ id: `demo-books-${prefix}${n}`, number: `${prefix}-2026-${String(9000 + n)}`, type, date, amount: taka(amount), debitAccount, creditAccount, payee, note, purchaseId, ...stamp(date) } as Row);
  };
  const B = `acc:${bank}`;
  voucher("RV", "capital", "2026-06-02", 15000000, B, "capital", "Owner");
  voucher("RV", "loan-in", "2026-07-01", 5000000, B, "loan", "City Bank", "Project loan");
  voucher("JV", "journal", "2026-07-05", 450000, "fixed", B, undefined, "Office furniture and computers");
  for (const [month, name] of [["07", "July"], ["08", "August"], ["09", "September"], ["10", "October"], ["11", "November"], ["12", "December"]]) {
    voucher("CV", "transfer", `2026-${month}-01`, 150000, "cash", B, undefined, "Cash drawn for office");
    voucher("PV", "expense", `2026-${month}-05`, 40000, "rent", "cash", "Building owner", `Office rent, ${name}`);
    voucher("PV", "salary", `2026-${month}-07`, 35000, "salary", B, "Karim Ahmed", `Salary, ${name}`);
    voucher("PV", "salary", `2026-${month}-07`, 25000, "salary", B, "Nasrin Akter", `Salary, ${name}`);
  }
  voucher("PV", "expense", "2026-08-20", 120000, "marketing", B, "Sign Media", "Project billboard");
  voucher("PV", "supplier", "2026-09-15", 600000, "payable", B, "BSRM Steel Point", "Part payment", "demo-books-pur2");
  voucher("PV", "loan-out", "2026-10-01", 500000, "loan", B, "City Bank", "First repayment");
  voucher("PV", "expense", "2026-10-01", 115000, "interest", B, "City Bank", "Loan interest");
  voucher("RV", "income", "2026-10-20", 60000, "cash", "other-income", "Scrap buyer", "Sale of scrap");
  voucher("PV", "drawings", "2026-11-25", 200000, "drawings", B, "Owner", "Personal use");
  voucher("JV", "journal", "2026-12-20", 22500, "depreciation", "acc-dep", undefined, "Depreciation on furniture");
  voucher("JV", "journal", "2026-12-21", 60000, "salary", "outstanding", undefined, "December bonus not yet paid");
  await put("voucher", vouchers);

  console.log(`Demo books ready: ${vouchers.length} vouchers, 6 purchases, 5 contractor payments, 8 expenses.`);
}

main().finally(() => db.$disconnect());
