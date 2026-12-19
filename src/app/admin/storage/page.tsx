import { AdminText } from "@/components/admin/AdminLanguage";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { StorageExplorer } from "@/components/admin/storage/StorageExplorer";
import { buildStorageReport } from "@/lib/storageUsage";

/**
 * The reverse-lookup this app never had: every file ever uploaded through
 * it (Netlify Blobs in production, local disk in dev — `uploadStore.ts`
 * walks both), cross-referenced against every record that still points at
 * it. Gated on `settings.manage`, the same system-level permission as
 * Backup & Restore.
 */
export default async function AdminStoragePage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "settings.manage")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to view Storage." />
      </div>
    );
  }

  let files;
  try {
    files = await buildStorageReport();
  } catch {
    return (
      <div className="p-4 sm:p-6">
        <ErrorState description="The storage report couldn't be built. Please try again." />
      </div>
    );
  }

  return (
    <>
      <AdminPageHeader
        title={<AdminText>{"Storage"}</AdminText>}
        description={<AdminText>{"Every file ever uploaded — a gallery photo, a sent document, a blueprint — and which record (if any) still uses it."}</AdminText>}
        breadcrumbs={[{ label: "Settings", href: "/admin/settings" }, { label: "Storage", localize: true }]}
      />
      <div className="p-4 sm:p-6">
        <StorageExplorer files={files} />
      </div>
    </>
  );
}
