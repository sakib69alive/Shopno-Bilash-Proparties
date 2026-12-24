import "server-only";
import { getSimbaBriefing } from "@/features/simba/briefing";
import { leadRepository } from "@/features/crm/repository";
import { userRepository } from "@/features/users/repository";
import { takeBurst } from "@/lib/auth/rateLimiter";
import { basePrisma } from "@/lib/db";
import { dhakaDay, dhakaHour, LAST_TRY_HOUR, planDigest, writeDigest, writeEnquiry, type DigestFacts } from "@/lib/email/digest";
import { readDigestState, readEmailSettings, writeDigestState } from "@/lib/email/store";
import { siteUrl } from "@/lib/emailTemplate";
import { sendMail } from "@/lib/mail";
import { recentRows } from "@/lib/security/ledger";
import type { Lead } from "@/types/crm";

/** Business news for the owner by email: each new enquiry at once, and a morning email only when something is new. */

const DAY = 86_400_000;
export const ownerEmail = () => process.env.NOTIFY_EMAIL || process.env.SECURITY_ALERT_EMAIL;
export const notifyConfigured = () => !!(process.env.RESEND_API_KEY && ownerEmail());

export const enquiryMessage = (lead: Lead) => (lead.notes ?? "").replace(/^Message: /, "");

export async function notifyNewEnquiry(lead: Lead): Promise<void> {
  if (!notifyConfigured()) return;
  const settings = await readEmailSettings();
  if (!settings.on.enquiry) return;
  // Leaves room in the free daily email allowance for security alerts, even if the forms are being abused.
  if (!(await takeBurst("mail:enquiry", 60, DAY))) return;
  const { subject, content } = writeEnquiry({ name: lead.name, phone: lead.phone, email: lead.email, source: lead.source, message: enquiryMessage(lead) }, settings, siteUrl());
  await sendMail(ownerEmail(), subject, content, { replyTo: lead.email });
}

/** Everything the morning email may talk about, as things stand at `now`. */
export async function digestFacts(now: Date): Promise<DigestFacts | null> {
  const [users, leads, history] = await Promise.all([userRepository.list(), leadRepository.list(), recentRows(basePrisma, 1000).catch(() => [])]);
  const admin = users.find((u) => u.role === "super_admin" && u.status === "active");
  if (!admin) return null;
  const money = await getSimbaBriefing(admin, undefined, now, Infinity);
  const weekAgo = new Date(now.getTime() - 8 * DAY).toISOString();
  return {
    now: now.toISOString(),
    late: money.debtors
      .filter((d) => d.overdue > 0)
      .map(({ customerId, name, phone, overdue, remaining, daysLate, unitLabels, next, lateIds }) => ({ customerId, name, phone, overdue, remaining, daysLate, unitLabels, next, lateIds })),
    overdue: money.due.overdue,
    dueSoon: money.due.dueSoon,
    leads: leads
      .filter((l) => l.status === "new" || l.createdAt > weekAgo)
      .map((l) => ({ id: l.id, name: l.name, phone: l.phone, source: l.source, createdAt: l.createdAt, waiting: l.status === "new", fromWebsite: l.createdBy === "website" })),
    alerts: history.filter((r) => r.kind === "alert" && r.alert && r.at > weekAgo).map((r) => ({ at: r.at, level: r.alert!.level, title: r.alert!.title[1], reason: r.alert!.reason[1] })),
  };
}

export type DigestResult = "sent" | "nothing" | "failed" | "off" | "early" | "done";

/**
 * Asked every hour of the morning. Nothing is marked as told until the email has really gone, so a failure is tried
 * again an hour later, and if the whole morning fails the news is in the next day's email.
 */
export async function runMorningEmail(now: Date = new Date()): Promise<DigestResult> {
  if (!notifyConfigured()) return "off";
  const [settings, state] = await Promise.all([readEmailSettings(), readDigestState()]);
  const day = dhakaDay(now);
  if (state.lastDay === day) return "done";
  if (dhakaHour(now) < settings.hour || dhakaHour(now) > LAST_TRY_HOUR) return "early";
  if (!settings.on.daily && !settings.on.weekly) return "off";
  const facts = await digestFacts(now);
  if (!facts) return "failed";
  const plan = planDigest(facts, state, settings);
  if (plan.kind) {
    const { subject, content } = writeDigest(plan.kind, plan, facts, settings, siteUrl());
    if (!(await sendMail(ownerEmail(), subject, content, { onceKey: `morning-${day}` }))) return "failed";
  }
  await writeDigestState(plan.kind || settings.on.daily ? plan.after : { ...state, lastDay: day });
  return plan.kind ? "sent" : "nothing";
}
