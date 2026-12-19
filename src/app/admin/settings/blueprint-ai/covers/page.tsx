import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { BlueprintAiTabs } from "@/components/admin/blueprintAi/BlueprintAiTabs";
import { CoverGuide } from "@/components/admin/blueprintAi/CoverGuide";

export default async function ProjectCoversPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "settings.manage")) {
    return <PermissionDeniedState description="You don't have permission to open these settings." />;
  }
  return (
    <>
      <AdminPageHeader title="Project covers" breadcrumbs={[{ label: "Settings", href: "/admin/settings" }, { label: "Project covers" }]} />
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <BlueprintAiTabs active="covers" />
        <CoverGuide />
      </div>
    </>
  );
}
