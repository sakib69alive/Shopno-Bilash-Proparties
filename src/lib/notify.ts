import "server-only";
import { getSimbaBriefing } from "@/features/simba/briefing";
import { leadRepository } from "@/features/crm/repository";
import { userRepository } from "@/features/users/repository";
import { takeBurst } from "@/lib/auth/rateLimiter";
import { bdWhatsAppNumber } from "@/lib/contactLinks";
import { basePrisma } from "@/lib/db";
import { siteUrl as site, type EmailBlock } from "@/lib/emailTemplate";
import { sendMail } from "@/lib/mail";
import { recentRows } from "@/lib/security/ledger";
import type { Lead } from "@/types/crm";

/** Business news for the owner by email: each new enquiry at once, and a short summary every morning. */

const DAY = 86_400_000;
const owner = () => process.env.NOTIFY_EMAIL || process.env.SECURITY_ALERT_EMAIL;
export const notifyConfigured = () => !!(process.env.RESEND_API_KEY && owner());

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
  const dial = lead.phone.replace(/[^\d+]/g, "");
  await sendMail(
    owner(),
    `[Shopno Bilash] নতুন enquiry: ${lead.name}`,
    {
      kicker: "নতুন enquiry",
      title: `${lead.name} যোগাযোগ করেছেন`,
      intro: "Website থেকে নতুন enquiry এসেছে। দ্রুত যোগাযোগ করলে ভালো সাড়া পাওয়া যায়।",
      blocks: [
        { rows: [["নাম", lead.name], ["ফোন", lead.phone], ...(lead.email ? [["Email", lead.email] as [string, string]] : []), ["ধরন", lead.source.replace(/^Website – /, "")]] },
        { heading: "তাঁর বার্তা" },
        { quote: (lead.notes ?? "").replace(/^Message: /, "") },
      ],
      buttons: [
        ...(dial.length >= 6 ? [{ label: "ফোন করুন", href: `tel:${dial}` }] : []),
        ...(chat ? [{ label: "WhatsApp", href: chat }] : []),
        { label: "Admin-এ দেখুন", href: `${site()}/admin/leads` },
      ],
    },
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

  const blocks: EmailBlock[] = [
    { stats: [["বকেয়া কিস্তি", taka(money.due.overdue)], ["সামনে দিতে হবে", taka(money.due.dueSoon)], ["নতুন enquiry", String(fresh.length)]] },
    { heading: `যাদের মনে করিয়ে দেবেন (${money.due.overdueClients} জন)` },
    late.length
      ? {
          items: late.slice(0, 8).map((d) => {
            const chat = whatsapp(d.phone);
            return {
              title: d.name,
              detail: [d.phone, d.daysLate ? `${d.daysLate} দিন দেরি` : ""].filter(Boolean).join(" · "),
              value: taka(d.overdue),
              link: chat ? { label: "WhatsApp-এ reminder", href: `${chat}?text=${encodeURIComponent(d.message)}` } : undefined,
            };
          }),
        }
      : { note: "কারও বকেয়া নেই।" },
    { heading: `নতুন enquiry (${fresh.length}টি)` },
    fresh.length ? { items: fresh.slice(0, 10).map((l) => ({ title: l.name, detail: `${l.phone} · ${l.source.replace(/^Website – /, "")}` })) } : { note: "গত ২৪ ঘণ্টায় নতুন enquiry আসেনি।" },
    { heading: `নিরাপত্তা সতর্কবার্তা (${alerts.length}টি)` },
    alerts.length ? { items: alerts.slice(0, 8).map((r) => ({ title: r.alert!.title[1], detail: r.alert!.reason[1] })) } : { note: "কোনো সমস্যা ধরা পড়েনি।" },
  ];

  const sent = await sendMail(owner(), `[Shopno Bilash] সকালের সারাংশ: ${fresh.length} enquiry, বকেয়া ${taka(money.due.overdue)}`, {
    kicker: "সকালের সারাংশ",
    title: "আজকের অবস্থা এক নজরে",
    intro: "গত ২৪ ঘণ্টার enquiry ও সতর্কবার্তা, আর এখন পর্যন্ত বকেয়া।",
    blocks,
    buttons: [{ label: "Dashboard খুলুন", href: `${site()}/admin` }, { label: "আজকের হিসাব", href: `${site()}/admin/today` }],
  });
  return sent ? "sent" : "failed";
}
