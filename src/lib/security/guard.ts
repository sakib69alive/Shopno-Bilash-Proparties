import "server-only";
import { basePrisma } from "@/lib/db";
import { takeBurst } from "@/lib/auth/rateLimiter";
import { appendToLedger, recentRows } from "./ledger";
import { raiseAlert } from "./alerts";
import { requestContext } from "./extension";

/**
 * The watchman: temporary blocks, a public-form pause when an attack is wide, and the alerts for both.
 * Blocks always run out by themselves, and nothing here ever deletes data or disables an account.
 */

const HOUR = 3_600_000;
const blockKey = (ip: string) => `block:${ip}`;
const EMERGENCY = "security:emergency";

async function until(key: string): Promise<number> {
  const row = await basePrisma.rateLimitAttempt.findUnique({ where: { id: key } }).catch(() => null);
  const value = (row?.data as { until?: number } | undefined)?.until ?? 0;
  return value > Date.now() ? value : 0;
}

async function setUntil(key: string, value: number, why: string) {
  const data = { until: value, why };
  await basePrisma.rateLimitAttempt.upsert({ where: { id: key }, create: { id: key, data }, update: { data } });
}

export const isBlocked = async (ip?: string) => !!ip && !!(await until(blockKey(ip)));

/**
 * Sign-in is refused only to an address caught guessing passwords. Mobile networks share one address between many
 * people, so a bot's address must not keep the owner out of their own site.
 */
export async function isSignInBlocked(ip?: string) {
  if (!ip || !(await until(blockKey(ip)))) return false;
  const row = await basePrisma.rateLimitAttempt.findUnique({ where: { id: blockKey(ip) } }).catch(() => null);
  return (row?.data as { why?: string } | undefined)?.why !== "bot";
}
export const emergencyUntil = () => until(EMERGENCY);
export const setEmergency = (minutes: number) => setUntil(EMERGENCY, minutes ? Date.now() + minutes * 60_000 : 0, "manual");
export const unblock = (ip: string) => basePrisma.rateLimitAttempt.delete({ where: { id: blockKey(ip) } }).catch(() => null);

export async function blockedList() {
  const rows = await basePrisma.rateLimitAttempt.findMany({ where: { id: { startsWith: "block:" } } });
  return rows
    .map((r) => ({ ip: r.id.slice(6), ...(r.data as { until: number; why: string }) }))
    .filter((r) => r.until > Date.now());
}

async function block(ip: string, hours: number, why: string) {
  await setUntil(blockKey(ip), Date.now() + hours * HOUR, why);
}

const note = (action: string, context: { ip?: string; device?: string }, after?: unknown, actor = "website") =>
  appendToLedger(basePrisma, { at: new Date().toISOString(), kind: action.startsWith("auth.") ? "signin" : "event", action, actor, ip: context.ip, device: context.device, after });

/** Something only a bot does: asking for a WordPress or secrets file, or filling in the hidden form field. */
export async function reportBot(what: string) {
  const context = await requestContext();
  const ip = context.ip ?? "unknown";
  if (await isBlocked(context.ip)) return;
  // A few rows per address are enough; a flood must not fill the history.
  if (await takeBurst(`probe:${ip}`, 5, HOUR)) {
    await note("security.probe", context, { tried: what.slice(0, 120) });
  } else if (context.ip) {
    await block(context.ip, 24, "bot");
    await raiseAlert(basePrisma, { level: 2, code: "bot-blocked", title: ["A bot was blocked", "একটি bot আটকানো হয়েছে"], reason: [`It kept probing the site (${what}).`, `বারবার দুর্বল জায়গা খুঁজছিল (${what})।`], done: ["This address cannot send forms for 24 hours.", "এই ঠিকানা থেকে ২৪ ঘণ্টা form পাঠানো বন্ধ।"] }, context);
  }
  if (!(await takeBurst("probe:all", 60, 10 * 60_000)) && !(await emergencyUntil())) {
    await setUntil(EMERGENCY, Date.now() + 30 * 60_000, "attack");
    await raiseAlert(basePrisma, { level: 3, code: "attack", title: ["The website is under attack", "Website-এ আক্রমণ হচ্ছে"], reason: ["Very many bot requests from several places within 10 minutes.", "১০ মিনিটে অনেক জায়গা থেকে অনেক bot-এর চেষ্টা।"], done: ["Public forms are paused for 30 minutes. They reopen by themselves.", "Public form ৩০ মিনিট বন্ধ। নিজে থেকেই আবার খুলবে।"] }, context);
  }
}

/** Too many wrong tries for one account. */
export async function reportLockout(who: string) {
  const context = await requestContext();
  await raiseAlert(basePrisma, { level: 2, code: "lockout", title: ["Many wrong passwords for one account", "একটি account-এ বারবার ভুল password"], reason: [`Account: ${who}`, `Account: ${who}`], done: ["That account's sign-in is paused for a while.", "ঐ account-এ কিছুক্ষণ login বন্ধ।"] }, context);
}

/** One wrong sign-in. Many from one address, across any accounts, blocks the address. */
export async function reportFailedLogin(who: string, record = true) {
  const context = await requestContext();
  if (record) await note("auth.login.failed", context, { account: who });
  if (context.ip && !(await takeBurst(`login-ip:${context.ip}`, 30, 15 * 60_000))) {
    await block(context.ip, 1, "password guessing");
    await raiseAlert(basePrisma, { level: 3, code: "guessing", title: ["Someone is guessing passwords", "কেউ password আন্দাজ করছে"], reason: ["More than 30 wrong sign-ins from one address in 15 minutes.", "১৫ মিনিটে এক ঠিকানা থেকে ৩০টির বেশি ভুল login।"], done: ["That address is blocked for 1 hour.", "ঐ ঠিকানা ১ ঘণ্টার জন্য বন্ধ।"] }, context);
  }
}

/** A staff member signing in from a phone or computer they have never used here. Call before recording the sign-in. */
export async function checkNewDevice(userId: string, name: string) {
  const context = await requestContext();
  const past = (await recentRows(basePrisma, 1000).catch(() => [])).filter((r) => r.actor === userId && r.action === "auth.login");
  if (!context.device || !past.length || past.some((r) => r.device === context.device)) return;
  await raiseAlert(basePrisma, { level: 2, code: "new-device", title: ["Sign-in from a new device", "নতুন device থেকে login"], reason: [`${name} signed in from a device not seen before.`, `${name} আগে দেখা যায়নি এমন device থেকে login করেছেন।`], done: ["The sign-in was allowed. If it was not them, change the password.", "Login হয়েছে। তিনি না হলে password বদলান।"] }, { ...context, actor: userId });
}
