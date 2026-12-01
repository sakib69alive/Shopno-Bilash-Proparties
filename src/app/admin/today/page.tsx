import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { CostEstimator } from "@/components/admin/daily/CostEstimator";
import { SpendStrip } from "@/components/admin/daily/SpendStrip";
import { getSpendSummary } from "@/features/finance/spendSummary";
import { getTodayDesk } from "@/features/finance/todayDesk";
import { getCurrentUser } from "@/lib/auth";
import { formatBDT } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

/** One phone-sized page for the things done every day: what was spent today, material that came in, a quick "what will this cost?" calculator, and what each person's share averages out to. */
export default async function TodayPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "finance.view")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view spending." />
      </div>
    );
  }
  const [summary, desk] = await Promise.all([getSpendSummary(user), getTodayDesk(user)]);
  const canRecord = hasPermission(user.role, "finance.manage");

  return (
    <>
      <AdminPageHeader title="Today" description="Today's spending, material that came in, and a quick cost check before you spend." />
      <SpendStrip
        items={[
          { label: "Spent today", value: summary.spentToday, sub: `Cash ${Math.round(summary.spentTodayCash).toLocaleString("en-BD")} · Bank ${Math.round(summary.spentTodayBank).toLocaleString("en-BD")}` },
          { label: "Material bought today", value: summary.materialToday },
          { label: "Spent this month", value: summary.spentMonth },
          { label: "Material not paid yet", value: summary.materialOwed, sub: summary.materialOwedCount ? `${summary.materialOwedCount} purchase${summary.materialOwedCount === 1 ? "" : "s"}` : "Nothing owed", tone: "bad" },
        ]}
      />
      <div className="mx-auto flex max-w-2xl flex-col gap-5 p-4 sm:p-6">
        {canRecord && (
          <div className="grid grid-cols-3 gap-2">
            {[["expense", "Khoroch"], ["material", "Material"], ["contractor", "Labour"]].map(([mode, label]) => (
              <Link key={mode} href={`/admin/daily?mode=${mode}`} className="bg-accent text-accent-foreground flex min-h-12 items-center justify-center rounded-xl text-sm font-semibold">+ {label}</Link>
            ))}
          </div>
        )}

        <section aria-label="Material bought today" className="flex flex-col gap-2">
          <h2 className="text-h5 font-semibold">Material that came today</h2>
          {desk.materialsToday.length === 0 ? (
            <p className="text-body-sm text-fg-muted border-border rounded-xl border border-dashed p-4 text-center">No material written down for today yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {desk.materialsToday.map((m) => (
                <li key={m.id}>
                  <Link href={`/admin/procurement/purchases/${m.id}`} className="border-border bg-surface-raised flex items-start gap-3 rounded-xl border px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="text-body-sm block font-medium break-words">{m.title}</span>
                      <span className="text-caption text-fg-muted block break-words">{m.vendor}{m.project ? ` · ${m.project}` : ""}{m.paid ? "" : " · Not paid yet"}</span>
                    </span>
                    <span className="text-body-sm font-semibold tabular-nums">{formatBDT(m.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {desk.projects.length > 0 && <CostEstimator projects={desk.projects} canRecord={canRecord} />}

        <section aria-label="Average per owner" className="flex flex-col gap-2">
          <h2 className="text-h5 font-semibold">Average per person</h2>
          <p className="text-caption text-fg-muted">Total cost and budget left, divided by the people who own flats in each project.</p>
          {desk.projects.map((p) => (
            <div key={p.id} className="border-border bg-surface-raised rounded-xl border p-3">
              <p className="text-body-sm font-semibold">{p.name}</p>
              <p className="text-caption text-fg-muted">{p.ownerCount} owner{p.ownerCount === 1 ? "" : "s"} · {p.unitCount} flat{p.unitCount === 1 ? "" : "s"}</p>
              <dl className="text-body-sm mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                <dt className="text-fg-muted">Spent so far</dt><dd className="text-right tabular-nums">{formatBDT(p.spent)}</dd>
                <dt className="text-fg-muted">Each person's share so far</dt><dd className="text-right font-semibold tabular-nums">{p.ownerCount ? formatBDT(p.spentPerOwner) : "—"}</dd>
                {p.budget > 0 && (<><dt className="text-fg-muted">Budget left</dt><dd className="text-right tabular-nums">{formatBDT(p.remaining)}</dd>
                <dt className="text-fg-muted">Left per person</dt><dd className="text-right font-semibold tabular-nums">{p.ownerCount ? formatBDT(p.remainingPerOwner) : "—"}</dd></>)}
              </dl>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
