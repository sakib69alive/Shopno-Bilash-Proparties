import Link from "next/link";
import { AdminText } from "@/components/admin/AdminLanguage";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { QuickOpenHub } from "@/components/admin/quickOpen/QuickOpenHub";
import { SpendStrip } from "@/components/admin/daily/SpendStrip";
import { projectRepository } from "@/features/projects/repository";
import { filterVisibleProjectsList } from "@/lib/projectScope";
import { getSpendSummary } from "@/features/finance/spendSummary";

export const dynamic = "force-dynamic";

/** Quick-open board for daily spending: write a khoroch, pay labour, and reach every expense screen and report. */
export default async function KhorochPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "finance.view")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view spending." />
      </div>
    );
  }
  const [projects, summary] = await Promise.all([projectRepository.list(), getSpendSummary(user)]);
  const visible = filterVisibleProjectsList(user, projects);

  return (
    <>
      <AdminPageHeader
        title={<AdminText>{"Khoroch page"}</AdminText>}
        description={<AdminText>{"Write down what was spent today, pay labour, and open every spending screen and report."}</AdminText>}
        primaryAction={hasPermission(user.role, "finance.manage") ? <Link href="/admin/daily?mode=expense" className="bg-accent text-accent-foreground rounded-lg px-4 py-2.5 text-sm font-medium"><AdminText>{"Write today's khoroch"}</AdminText></Link> : undefined}
      />
      <SpendStrip
        items={[
          { label: "Spent today", value: summary.spentToday, sub: `Cash ${Math.round(summary.spentTodayCash).toLocaleString("en-BD")} · Bank ${Math.round(summary.spentTodayBank).toLocaleString("en-BD")}` },
          { label: "Spent this month", value: summary.spentMonth },
          { label: "Material not paid yet", value: summary.materialOwed, sub: summary.materialOwedCount ? `${summary.materialOwedCount} purchase${summary.materialOwedCount === 1 ? "" : "s"}` : "Nothing owed", tone: "bad" },
        ]}
      />
      <QuickOpenHub
        board="khoroch"
        role={user.role}
        options={{ webProject: [], webProperty: [], project: visible.map((p) => ({ value: p.id, label: p.name })), client: [] }}
      />
    </>
  );
}
