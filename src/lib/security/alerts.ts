import "server-only";
import type { PrismaClient } from "@prisma/client";
import { appendToLedger, recentRows, type LedgerBody } from "./ledger";

export type Alert = NonNullable<LedgerBody["alert"]>;

export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.SECURITY_ALERT_EMAIL);

/** Sent through Resend's HTTP API; without a key the alert still shows in the admin panel. */
export async function sendAlertEmail(subject: string, lines: string[]): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.SECURITY_ALERT_FROM || "onboarding@resend.dev", to: process.env.SECURITY_ALERT_EMAIL, subject, text: lines.join("\n") }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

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
  await sendAlertEmail(`[Shopno Bilash] ${alert.level === 3 ? "URGENT: " : ""}${alert.title[0]}`, [
    alert.title[1],
    "",
    `কেন / Why: ${alert.reason[1]} / ${alert.reason[0]}`,
    `System কী করেছে / Done: ${alert.done[1]} / ${alert.done[0]}`,
    `সময় / Time: ${new Date(at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} (Dhaka)`,
    `কে / Who: ${context.actor ?? "system"}`,
    `IP: ${context.ip ?? "unknown"}`,
    `Device: ${context.device ?? "unknown"}`,
    "",
    `History seal: #${row?.seq ?? "?"} ${row?.seal.slice(0, 16) ?? ""}`,
    "Admin panel → নিরাপত্তা (Security)",
  ]);
}
