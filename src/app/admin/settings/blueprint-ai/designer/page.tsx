import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { BlueprintAiTabs } from "@/components/admin/blueprintAi/BlueprintAiTabs";
import { FloorDesigner } from "@/components/admin/floorDesigner/FloorDesigner";

/** A self-contained floor-plan designer (walls, furniture library, text, reference picture/PDF, SVG export). Same permission as the rest of Blueprint AI. */
export default async function FloorPlanDesignerPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "settings.manage")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to use the floor plan designer." />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 p-3 sm:p-4">
      <BlueprintAiTabs active="designer" />
      <FloorDesigner />
    </div>
  );
}
