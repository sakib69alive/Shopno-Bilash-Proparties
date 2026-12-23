import "server-only";
import { getSimbaBriefing } from "@/features/simba/briefing";
import { leadRepository } from "@/features/crm/repository";
import { userRepository } from "@/features/users/repository";
import { takeBurst } from "@/lib/auth/rateLimiter";
import { bdWhatsAppNumber } from "@/lib/contactLinks";
import { basePrisma } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { recentRows } from "@/lib/security/ledger";
import type { Lead } from "@/types/crm";

/** Business news for the owner by email: each new enquiry at once, and a short summary every morning. */

const DAY = 86_400_000;
const owner = () => process.env.NOTIFY_EMAIL || process.env.SECURITY_ALERT_EMAIL;
export const notifyConfigured = () => !!(process.env.RESEND_API_KEY && owner());

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "https://shopnobilashproparties.netlify.app").replace(/\/$/, "");
const taka = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;
const whatsapp = (phone?: string) => {
  const number = bdWhatsAppNumber(phone);
  return number ? `https://wa.me/${number}` : undefined;
};

export async function notifyNewEnquiry(lead: Lead): Promise<void> {
  if (!notifyConfigured()) return;
  // Leaves room in the free daily email allowance for security alerts, even if the forms are being abused.
  if (!(await takeBurst("mail:enquiry", 60, DAY))) return;
  const chat = whatsapp(lead.phone);
  await sendMail(
    owner(),
    `[Shopno Bilash] নতুন enquiry: ${lead.name}`,
    [
      "Website থেকে নতুন enquiry এসেছে।",
      "",
      `নাম: ${lead.name}`,
      `ফোন: ${lead.phone}`,
      ...(lead.email ? [`Email: ${lead.email}`] : []),
      ...(chat ? [`WhatsApp: ${chat}`] : []),
      `ধরন: ${lead.source}`,
      "",
      lead.notes ?? "",
      "",
      `Admin-এ দেখুন: ${site()}/admin/leads`,
    ],
    lead.email,
  );
}

/** "nothing" means there was no news, so no email went out (a forced send goes out anyway). */
export async function sendDailySummary(force = false): Promise<"sent" | "nothing" | "failed" | "off"> {
  if (!notifyConfigured()) return "off";
  const since = new Date(Date.now() - DAY).toISOString();
  const [users, leads, history] = await Promise.all([userRepository.list(), leadRepository.list(), recentRows(basePrisma, 1000).catch(() => [])]);
  const admin = users.find((u) => u.role === "super_admin" && u.status === "active");
  if (!admin) return "failed";
  const money = await getSimbaBriefing(admin);
  const fresh = leads.filter((l) => l.createdAt > since && l.createdBy === "website");
  const alerts = history.filter((r) => r.kind === "alert" && r.at > since);
  const late = money.debtors.filter((d) => d.overdue > 0);
  if (!force && !fresh.length && !late.length && !alerts.length) return "nothing";

  const lines = ["গত ২৪ ঘণ্টা ও আজকের অবস্থা", "", `■ নতুন enquiry: ${fresh.length}টি`];
  for (const l of fresh.slice(0, 10)) lines.push(`- ${l.name}, ${l.phone} (${l.source})`);
  lines.push("", `■ বকেয়া কিস্তি: ${taka(money.due.overdue)} (${money.due.overdueClients} জন)`);
  for (const d of late.slice(0, 8)) lines.push(`- ${d.name}${d.phone ? `, ${d.phone}` : ""}: ${taka(d.overdue)}${d.daysLate ? `, ${d.daysLate} দিন দেরি` : ""}${whatsapp(d.phone) ? ` | ${whatsapp(d.phone)}` : ""}`);
  lines.push(`সামনে দিতে হবে: ${taka(money.due.dueSoon)}`);
  lines.push("", `■ নিরাপত্তা সতর্কবার্তা: ${alerts.length}টি`);
  for (const r of alerts.slice(0, 8)) lines.push(`- ${r.alert!.title[1]}`);
  lines.push("", `Admin: ${site()}/admin`);

  const sent = await sendMail(owner(), `[Shopno Bilash] সকালের সারাংশ: ${fresh.length} enquiry, বকেয়া ${taka(money.due.overdue)}`, lines);
  return sent ? "sent" : "failed";
}
