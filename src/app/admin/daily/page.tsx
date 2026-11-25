import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { filterVisibleProjectsList, canAccessProject } from "@/lib/projectScope";
import { countsTowardActualCost } from "@/lib/transactionStatus";
import { formatBDT } from "@/lib/format";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DailyEntry } from "@/components/admin/daily/DailyEntry";
import { projectRepository } from "@/features/projects/repository";
import { customerPaymentRepository, projectExpenseRepository } from "@/features/finance/repository";
import { contractorPaymentRepository, contractorRepository } from "@/features/contractors/repository";
import { materialRepository, purchaseRepository, vendorRepository } from "@/features/procurement/repository";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;
const todayInDhaka = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
const shift = (date: string, days: number) => new Date(new Date(date + "T00:00:00Z").getTime() + days * DAY).toISOString().slice(0, 10);
const bucket = (m: unknown) => (m === "cash" ? "cash" : m ? "bank" : "other");

interface Line {
  id: string;
  kind: "in" | "expense" | "material" | "contractor";
  title: string;
  sub: string;
  amount: number;
  method?: string;
  href: string;
  note?: string;
}

const METHOD_LABEL: Record<string, string> = { cash: "Cash", "bank-transfer": "Bank", bkash: "bKash", nagad: "Nagad", rocket: "Rocket", cheque: "Cheque", card: "Card", other: "Other", "mobile-banking": "Mobile banking" };
const KIND_LABEL = { in: "Received", expense: "Khoroch", material: "Material", contractor: "Labour / Contractor" } as const;

export default async function DailyKhataPage({ searchParams }: { searchParams: Promise<{ date?: string; project?: string; mode?: string }> }) {
  const user = await getCurrentUser();
  const can = user && {
    expense: hasPermission(user.role, "finance.manage"),
    material: hasPermission(user.role, "procurement.manage"),
    contractor: hasPermission(user.role, "construction.manage"),
  };
  if (!user || !can || !(can.expense || can.material || can.contractor)) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to record daily entries." />
      </div>
    );
  }

  const params = await searchParams;
  const today = todayInDhaka();
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;
  const [allProjects, vendors, materials, contractors, expenses, purchases, contractorPayments, received] = await Promise.all([
    projectRepository.list(),
    vendorRepository.list(),
    materialRepository.list(),
    contractorRepository.list(),
    projectExpenseRepository.list(),
    purchaseRepository.list(),
    contractorPaymentRepository.list(),
    hasPermission(user.role, "finance.view") ? customerPaymentRepository.list() : Promise.resolve([]),
  ]);
  const projects = filterVisibleProjectsList(user, allProjects);
  const projectName = new Map(allProjects.map((p) => [p.id, p.name]));
  const vendorName = new Map(vendors.map((v) => [v.id, v.name]));
  const materialById = new Map(materials.map((m) => [m.id, m]));
  const contractorName = new Map(contractors.map((c) => [c.id, c.name]));
  const filterProject = params.project && projects.some((p) => p.id === params.project) ? params.project : undefined;
  const inScope = (projectId?: string) => (projectId ? canAccessProject(user, projectId) && (!filterProject || projectId === filterProject) : !filterProject && user.role !== undefined);

  const lines: Line[] = [];
  for (const e of expenses) {
    if (e.date.slice(0, 10) !== date || !inScope(e.projectId) || !countsTowardActualCost(e.status)) continue;
    lines.push({ id: e.id, kind: "expense", title: e.description === e.category ? e.category : `${e.category} — ${e.description}`, sub: projectName.get(e.projectId) ?? "", amount: e.amount.amount, method: e.paymentMethod, href: `/admin/finance/expenses/${e.id}` });
  }
  for (const p of purchases) {
    if ((p.purchaseDate ?? "").slice(0, 10) !== date || p.status === "cancelled" || !inScope(p.projectId)) continue;
    const m = p.materialId ? materialById.get(p.materialId) : undefined;
    lines.push({
      id: p.id,
      kind: "material",
      title: `${p.quantity ?? ""} ${p.unit ?? ""} ${m?.name ?? "Material"}`.replace(/\s+/g, " ").trim(),
      sub: `${vendorName.get(p.vendorId) ?? "Supplier"} · ${projectName.get(p.projectId) ?? ""}${p.unitPrice ? ` · ${formatBDT(p.unitPrice.amount)} each` : ""}`,
      amount: p.total.amount,
      method: p.paymentStatus === "paid" ? p.paymentMethod ?? "other" : undefined,
      note: p.paymentStatus === "paid" ? undefined : p.paymentStatus === "partially-paid" ? "Part paid" : "Not paid yet",
      href: `/admin/procurement/purchases/${p.id}`,
    });
  }
  for (const c of contractorPayments) {
    if (c.date.slice(0, 10) !== date || !inScope(c.projectId) || !countsTowardActualCost(c.status)) continue;
    lines.push({ id: c.id, kind: "contractor", title: contractorName.get(c.contractorId) ?? "Contractor", sub: projectName.get(c.projectId) ?? "", amount: c.amount.amount, method: c.paymentMethod, href: `/admin/construction` });
  }
  for (const r of received) {
    if (r.date.slice(0, 10) !== date || !inScope(r.projectId)) continue;
    lines.push({ id: r.id, kind: "in", title: "Client payment", sub: r.projectId ? projectName.get(r.projectId) ?? "" : "", amount: r.amount.amount, method: r.method, href: `/admin/sales/payments` });
  }

  const sum = (rows: Line[]) => rows.reduce((s, l) => s + l.amount, 0);
  const outs = lines.filter((l) => l.kind !== "in");
  const paidOuts = outs.filter((l) => l.method !== undefined || l.kind !== "material");
  const unpaidMaterial = outs.filter((l) => l.kind === "material" && l.method === undefined);
  const ins = lines.filter((l) => l.kind === "in");
  const split = (rows: Line[]) => ({ cash: sum(rows.filter((l) => bucket(l.method) === "cash")), bank: sum(rows.filter((l) => bucket(l.method) === "bank")), other: sum(rows.filter((l) => bucket(l.method) === "other")) });
  const out = split(paidOuts);
  const inn = split(ins);
  const link = (d: string) => `/admin/daily?date=${d}${filterProject ? `&project=${filterProject}` : ""}`;
  const pretty = new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <AdminPageHeader title="Daily khata" description="Write down today's money in a few taps: khoroch, material, labour. Everything lands in the normal reports." />
      <div className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-6">
        <DailyEntry
          projects={projects.map((p) => ({ id: p.id, name: p.name }))}
          defaultProjectId={filterProject}
          initialMode={params.mode === "material" || params.mode === "contractor" || params.mode === "expense" ? params.mode : undefined}
          date={date}
          vendors={vendors.filter((v) => v.status !== "inactive").map((v) => ({ id: v.id, name: v.name }))}
          materials={materials.filter((m) => m.status !== "inactive").map((m) => ({ id: m.id, name: m.name, unit: m.unit }))}
          contractors={contractors.filter((c) => c.status !== "inactive").map((c) => ({ id: c.id, name: c.name }))}
          can={can}
        />

        <section aria-label="Day summary" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <Link href={link(shift(date, -1))} aria-label="Previous day" className="border-border text-fg flex size-11 items-center justify-center rounded-full border"><ChevronLeft aria-hidden className="size-5" /></Link>
            <div className="text-center">
              <p className="text-body-sm font-semibold">{pretty}</p>
              {date !== today && <Link href={link(today)} className="text-caption text-accent font-semibold">Back to today</Link>}
            </div>
            <Link href={link(shift(date, 1))} aria-label="Next day" className="border-border text-fg flex size-11 items-center justify-center rounded-full border"><ChevronRight aria-hidden className="size-5" /></Link>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="border-border bg-surface-raised rounded-xl border p-3">
              <p className="text-caption text-fg-subtle">Spent</p>
              <p className="text-h5 font-semibold tabular-nums">{formatBDT(sum(paidOuts))}</p>
              <p className="text-caption text-fg-muted">Cash {formatBDT(out.cash)} · Bank {formatBDT(out.bank)}{out.other ? ` · Other ${formatBDT(out.other)}` : ""}</p>
            </div>
            <div className="border-border bg-surface-raised rounded-xl border p-3">
              <p className="text-caption text-fg-subtle">Received</p>
              <p className="text-h5 font-semibold tabular-nums">{formatBDT(sum(ins))}</p>
              <p className="text-caption text-fg-muted">Cash {formatBDT(inn.cash)} · Bank {formatBDT(inn.bank)}{inn.other ? ` · Other ${formatBDT(inn.other)}` : ""}</p>
            </div>
          </div>
          {unpaidMaterial.length > 0 && <p className="text-caption text-fg-muted">Plus {formatBDT(sum(unpaidMaterial))} of material bought but not paid yet (baki).</p>}

          {lines.length === 0 ? (
            <p className="text-body-sm text-fg-muted border-border rounded-xl border border-dashed p-4 text-center">Nothing written down for this day yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {lines.map((l) => (
                <li key={l.kind + l.id}>
                  <Link href={l.href} className="border-border bg-surface-raised hover:border-accent flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors">
                    <span className="min-w-0 flex-1">
                      <span className="text-caption text-fg-subtle block">{KIND_LABEL[l.kind]}{l.method ? ` · ${METHOD_LABEL[l.method] ?? l.method}` : ""}{l.note ? ` · ${l.note}` : ""}</span>
                      <span className="text-body-sm block font-medium break-words">{l.title}</span>
                      {l.sub && <span className="text-caption text-fg-muted block break-words">{l.sub}</span>}
                    </span>
                    <span className={l.kind === "in" ? "text-accent-strong text-body-sm font-semibold tabular-nums" : "text-body-sm font-semibold tabular-nums"}>{l.kind === "in" ? "+" : "−"}{formatBDT(l.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
