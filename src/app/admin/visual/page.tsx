import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { VisualEditor } from "@/components/admin/visual/VisualEditor";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import { EMPTY_SITE_EDITS, sanitizeSiteEdits } from "@/lib/siteEdits";
import { projectContentRepository } from "@/features/projectContent/repository";
import { userRepository } from "@/features/users/repository";
import { canInspectClientPortals } from "@/features/ownerPortal/inspectionAccess";
import { resolveOwnerContext } from "@/lib/ownerContext";
import { PORTAL_ROLES } from "@/config/roles";

/** Visual editor: the real public pages in a Computer / Phone frame — click text or photos to change them, pick theme colours, publish. */
export default async function AdminVisualEditorPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "content.update")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to edit the public website." />
      </div>
    );
  }
  const [settings, webProjects, users] = await Promise.all([
    companySettingsRepository.findById(COMPANY_SETTINGS_ID),
    projectContentRepository.list(),
    canInspectClientPortals(user) ? userRepository.list() : Promise.resolve(null),
  ]);
  const projects = webProjects.map((p) => ({ id: p.id, slug: p.slug, name: p.name })).sort((a, b) => a.name.localeCompare(b.name));
  // Only clients who can actually sign in to the app (an active account linked to their customer / shareholder / landowner record).
  const clients = users
    ? users
        .filter((u) => u.status === "active" && PORTAL_ROLES.includes(u.role) && resolveOwnerContext(u))
        .map((u) => ({ userId: u.id, name: u.name, kind: u.role === "customer" ? "Client" : u.role === "shareholder" ? "Shareholder" : "Landowner" }))
        .sort((a, b) => a.name.localeCompare(b.name))
    : null;
  const initial = settings?.siteEdits ? sanitizeSiteEdits(settings.siteEdits) : EMPTY_SITE_EDITS;

  return (
    <>
      {/* No page header here: every pixel of height goes to the preview, so the phone can be shown as large as possible. */}
      <div className="p-3">
        <VisualEditor initial={initial} projects={projects} clients={clients} />
      </div>
    </>
  );
}
