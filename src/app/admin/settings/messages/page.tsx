import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { T } from "@/components/admin/accounting/T";
import { MessageStudio } from "@/components/admin/messages/MessageStudio";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { getCurrentUser } from "@/lib/auth";
import { nextRun } from "@/lib/email/digest";
import { readDigestState, readEmailSettings } from "@/lib/email/store";
import { siteUrl } from "@/lib/emailTemplate";
import { digestFacts, notifyConfigured } from "@/lib/notify";
import { latestEnquiry } from "./data";

export const metadata = { title: "Email & Messages" };

export default async function MessagesPage() {
  const user = await getCurrentUser();
  if (user?.role !== "super_admin") {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="Only the Super Admin can change the emails and messages." />
      </div>
    );
  }
  const [settings, state] = await Promise.all([readEmailSettings(), readDigestState()]);
  const now = new Date();
  const [facts, enquiry] = await Promise.all([digestFacts(nextRun(settings, state, now)), latestEnquiry()]);

  return (
    <>
      <AdminPageHeader
        title={<T en="Email & Messages" bn="Email ও Message" />}
        description={<T en="Choose which emails you get, change the wording, and see exactly how it will look before it goes." bn="কোন email আসবে ঠিক করুন, লেখা বদলান, আর পাঠানোর আগে হুবহু কেমন দেখাবে দেখে নিন।" />}
      />
      {facts && <MessageStudio settings={settings} state={state} facts={facts} enquiry={enquiry} site={siteUrl()} now={now.toISOString()} configured={notifyConfigured()} />}
    </>
  );
}
