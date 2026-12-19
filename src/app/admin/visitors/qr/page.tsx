import { AdminText } from "@/components/admin/AdminLanguage";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { QrStudio } from "@/components/admin/visitors/QrStudio";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

/** Admin → Visitors → QR codes: make a tracked QR code for a flyer, banner or billboard and download it as SVG or PNG. */
export default async function AdminQrCodesPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "reports.view")) {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="You don't have permission to make QR codes." />
      </div>
    );
  }

  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const siteUrl = /localhost|127\.0\.0\.1/.test(configured) ? "" : configured;

  return (
    <>
      <AdminPageHeader
        title={<AdminText>{"QR codes"}</AdminText>}
        breadcrumbs={[{ label: "Visitors", href: "/admin/visitors" }, { label: "QR codes", localize: true }]}
        description={<AdminText>{"Make a QR code for an ad, flyer or banner. Every scan is counted under its own name in Visitors. After you buy a domain, come back, put the new address in and download the codes again."}</AdminText>}
      />
      <div className="p-4 sm:p-6">
        <QrStudio siteUrl={siteUrl} />
      </div>
    </>
  );
}
