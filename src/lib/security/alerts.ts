import "server-only";
import type { PrismaClient } from "@prisma/client";
import { sendMail } from "@/lib/mail";
import { dhakaTime, siteUrl, type EmailContent } from "@/lib/emailTemplate";
import { appendToLedger, recentRows, type LedgerBody } from "./ledger";

export type Alert = NonNullable<LedgerBody["alert"]>;

export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.SECURITY_ALERT_EMAIL);

export const sendAlertEmail = (subject: string, content: EmailContent) => sendMail(process.env.SECURITY_ALERT_EMAIL, subject, content);

const raisedHere = new Map<string, number>();

/** Records an alert, and emails it (level 2 and up) unless the same kind already went out within the last hour. */
export async function raiseAlert(base: PrismaClient, alert: Alert, context: { actor?: string; ip?: string; device?: string } = {}): Promise<void> {
  const at = new Date().toISOString();
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  // Claimed before any waiting, so many changes landing together send one alert, not one each.
  const key = `${alert.code}|${context.ip ?? ""}`;
  if ((raisedHere.get(key) ?? 0) > Date.now() - 3_600_000) return;
  raisedHere.set(key, Date.now());
  const recent = await recentRows(base, 200).catch(() => []);
  const repeated = recent.some((r) => r.kind === "alert" && r.alert?.code === alert.code && r.ip === context.ip && r.at > hourAgo);
  if (repeated) return;
  const row = await appendToLedger(base, { at, kind: "alert", action: "alert", actor: context.actor ?? "system", ip: context.ip, device: context.device, alert });
  if (alert.level < 2) return;
  await sendAlertEmail(`[Shopno Bilash] ${alert.level === 3 ? "URGENT: " : ""}${alert.title[0]}`, {
    kicker: alert.level === 3 ? "জরুরি সতর্কবার্তা" : "নিরাপত্তা সতর্কবার্তা",
    title: alert.title[1],
    intro: alert.title[0],
    urgent: alert.level === 3,
    blocks: [
      { heading: "কেন" },
      { quote: `${alert.reason[1]}\n${alert.reason[0]}` },
      { heading: "System কী করেছে" },
      { quote: `${alert.done[1]}\n${alert.done[0]}` },
      {
        rows: [
          ["সময়", `${dhakaTime(new Date(at))} (Dhaka)`],
          ["কে", context.actor ?? "system"],
          ["IP", context.ip ?? "unknown"],
          ["Device", context.device ?? "unknown"],
          ["History সিল", row ? `#${row.seq} ${row.seal.slice(0, 16)}` : "—"],
        ],
      },
    ],
    buttons: [{ label: "নিরাপত্তা পাতা খুলুন", href: `${siteUrl()}/admin/security` }],
  });
}
