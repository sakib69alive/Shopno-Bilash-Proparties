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

/** Quick-open board for materials: write a purchase, see stock, and reach every procurement screen. */
export default async function MaterialsPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "procurement.view")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view materials." />
      </div>
    );
  }
  const [projects, summary] = await Promise.all([projectRepository.list(), getSpendSummary(user)]);
  const visible = filterVisibleProjectsList(user, projects);

  return (
    <>
      <AdminPageHeader
        title={<AdminText>{"Materials page"}</AdminText>}
        description={<AdminText>{"Write down material you bought, check stock, and open every purchase and supplier screen."}</AdminText>}
        primaryAction={hasPermission(user.role, "procurement.manage") ? <Link href="/admin/daily?mode=material" className="bg-accent text-accent-foreground rounded-lg px-4 py-2.5 text-sm font-medium"><AdminText>{"Write a material bought"}</AdminText></Link> : undefined}
      />
      <SpendStrip
        items={[
          { label: "Material bought today", value: summary.materialToday },
          { label: "Material bought this month", value: summary.materialMonth },
          { label: "Not paid yet (baki)", value: summary.materialOwed, sub: summary.materialOwedCount ? `${summary.materialOwedCount} purchase${summary.materialOwedCount === 1 ? "" : "s"}` : "Nothing owed", tone: "bad" },
        ]}
      />
      <QuickOpenHub
        board="materials"
        role={user.role}
        options={{ webProject: [], webProperty: [], project: visible.map((p) => ({ value: p.id, label: p.name })), client: [] }}
      />
    </>
  );
}
