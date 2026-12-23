"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { recordAuditEvent } from "@/features/audit/repository";
import { siteUrl } from "@/lib/emailTemplate";
import { sendDailySummary } from "@/lib/notify";
import { sendAlertEmail } from "./alerts";
import { setEmergency, unblock } from "./guard";

async function requireOwner() {
  const user = await getCurrentUser();
  if (user?.role !== "super_admin") throw new Error("Forbidden");
  return user;
}

async function done(userId: string, action: string, entityId: string) {
  await recordAuditEvent({ actorUserId: userId, action, entityType: "Security", entityId });
  revalidatePath("/admin/security");
}

export async function unblockAction(formData: FormData) {
  const user = await requireOwner();
  const ip = String(formData.get("ip") ?? "");
  await unblock(ip);
  await done(user.id, "security.unblock", ip);
}

export async function pauseFormsAction(formData: FormData) {
  const user = await requireOwner();
  const minutes = formData.get("pause") === "1" ? 60 : 0;
  await setEmergency(minutes);
  await done(user.id, minutes ? "security.forms.pause" : "security.forms.resume", "public-forms");
}

export async function testEmailAction() {
  const user = await requireOwner();
  const sent = await sendAlertEmail("[Shopno Bilash] Test", {
    kicker: "পরীক্ষামূলক email",
    title: "Email ঠিকমতো পৌঁছাচ্ছে",
    intro: "This is a test from your website.",
    blocks: [{ note: "এখন থেকে নতুন enquiry, সকালের সারাংশ আর জরুরি সতর্কবার্তা এই ঠিকানায় আসবে।" }],
    buttons: [{ label: "Admin খুলুন", href: `${siteUrl()}/admin` }],
  });
  await done(user.id, sent ? "security.email.sent" : "security.email.failed", "test");
}

export async function sendSummaryAction() {
  const user = await requireOwner();
  const result = await sendDailySummary(true);
  await done(user.id, result === "sent" ? "security.summary.sent" : "security.summary.failed", "summary");
}
