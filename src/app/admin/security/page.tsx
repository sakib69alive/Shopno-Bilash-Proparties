import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { T } from "@/components/admin/accounting/T";
import { PermissionDeniedState } from "@/components/feedback/PermissionDeniedState";
import { userRepository } from "@/features/users/repository";
import { getCurrentUser } from "@/lib/auth";
import { basePrisma } from "@/lib/db";
import { pauseFormsAction, sendSummaryAction, testEmailAction, unblockAction } from "@/lib/security/actions";
import { emailConfigured } from "@/lib/security/alerts";
import { blockedList, emergencyUntil } from "@/lib/security/guard";
import { recentRows, verifyLedger, type LedgerRow } from "@/lib/security/ledger";

export const metadata = { title: "Security" };

const TABS = [
  { key: "alerts", en: "Alerts", bn: "সতর্কবার্তা", kinds: ["alert"] },
  { key: "changes", en: "What changed", bn: "কী কী বদলেছে", kinds: ["change", "event"] },
  { key: "signins", en: "Sign-ins", bn: "Login-এর ইতিহাস", kinds: ["signin"] },
];

const ACTIONS: Record<string, [string, string]> = {
  create: ["Added", "যোগ"],
  createMany: ["Added several", "একসাথে যোগ"],
  update: ["Changed", "বদল"],
  updateMany: ["Changed several", "একসাথে বদল"],
  delete: ["Removed", "মোছা"],
  deleteMany: ["Removed several", "একসাথে মোছা"],
  "security.probe": ["Bot probing", "Bot-এর চেষ্টা"],
  "security.unblock": ["Unblocked an address", "ঠিকানা ছাড়া হয়েছে"],
  "security.email.sent": ["Test email sent", "পরীক্ষামূলক email গেছে"],
  "security.email.failed": ["Test email failed", "পরীক্ষামূলক email যায়নি"],
  "security.summary.sent": ["Summary emailed", "সারাংশ email গেছে"],
  "security.summary.failed": ["Summary email failed", "সারাংশ email যায়নি"],
  "security.forms.pause": ["Paused public forms", "Public form বন্ধ"],
  "security.forms.resume": ["Reopened public forms", "Public form চালু"],
  "system.backup.download": ["Downloaded a backup", "Backup download"],
  "system.backup.restore": ["Restored a backup", "Backup restore"],
  "system.demo-data.remove": ["Removed demo data", "Demo data মোছা"],
  "auth.login": ["Signed in", "Login"],
  "auth.logout": ["Signed out", "Logout"],
  "auth.login.failed": ["Wrong password or PIN", "ভুল password বা PIN"],
};

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const show = (value: unknown) => (value === undefined || value === null || value === "" ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value));

/** A short "browser on system" from the long text a browser sends. */
function deviceName(device?: string) {
  if (!device) return "—";
  const system = /Android/.test(device) ? "Android" : /iPhone|iPad/.test(device) ? "iPhone" : /Windows/.test(device) ? "Windows" : /Mac OS/.test(device) ? "Mac" : /Linux/.test(device) ? "Linux" : "";
  const browser = /Edg\//.test(device) ? "Edge" : /OPR\//.test(device) ? "Opera" : /Chrome\//.test(device) ? "Chrome" : /Firefox\//.test(device) ? "Firefox" : /Safari\//.test(device) ? "Safari" : device.slice(0, 30);
  return system ? `${browser} · ${system}` : browser;
}

function Change({ row }: { row: LedgerRow }) {
  const before = (row.before ?? {}) as Record<string, unknown>;
  const after = (row.after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  if (!keys.length) return row.count ? <><T en="Records: " bn="সংখ্যা: " />{row.count}</> : null;
  return (
    <details>
      <summary className="text-accent cursor-pointer font-semibold"><T en="See details" bn="বিস্তারিত" /> ({keys.length})</summary>
      <dl className="mt-2 flex flex-col gap-1">
        {keys.map((k) => (
          <div key={k} className="break-all">
            <dt className="inline font-semibold">{k}: </dt>
            <dd className="inline">{row.before !== undefined && <span className="text-error line-through">{show(before[k])}</span>} {row.after !== undefined && <span>{show(after[k])}</span>}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ tab?: string; show?: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "super_admin") {
    return (
      <div className="p-4 sm:p-6">
        <PermissionDeniedState description="Only the Super Admin can see the security history." />
      </div>
    );
  }
  const q = await searchParams;
  const tab = TABS.find((t) => t.key === q.tab) ?? TABS[0];
  const take = Math.min(Math.max(Number(q.show) || 200, 200), 5000);

  let rows: LedgerRow[];
  let check;
  try {
    [rows, check] = await Promise.all([recentRows(basePrisma, 5000), verifyLedger(basePrisma)]);
  } catch {
    return (
      <div className="p-4 sm:p-6">
        <p className="border-error bg-error-soft text-error rounded-xl border p-4 font-semibold"><T en="The history table has not been created in this database yet, so nothing is being recorded." bn="এই database-এ history table এখনো তৈরি হয়নি, তাই কিছু লেখা হচ্ছে না।" /></p>
      </div>
    );
  }
  const [users, blocked, pausedUntil] = await Promise.all([userRepository.list(), blockedList(), emergencyUntil()]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  const who = (actor: string) => names.get(actor) ?? (actor === "website" ? <T en="A visitor" bn="Website-এর visitor" /> : actor === "system" ? "System" : actor);
  const matching = rows.filter((r) => tab.kinds.includes(r.kind));
  const list = matching.slice(0, take);
  const card = "border-border bg-surface-raised rounded-xl border p-4";
  const button = "border-border-strong text-fg hover:bg-surface rounded-lg border px-4 py-2 text-sm font-semibold";

  return (
    <>
      <AdminPageHeader title={<T en="Security" bn="নিরাপত্তা" />} description={<T en="Every change and sign-in, sealed so it can't be quietly altered, and the alerts from the site's watchman." bn="প্রতিটা পরিবর্তন ও login, এমনভাবে সিল করা যে চুপচাপ বদলানো যায় না; সাথে পাহারাদারের সতর্কবার্তা।" />} />
      <div className="flex flex-col gap-5 p-4 sm:p-6">
        <div className={`flex items-start gap-3 rounded-xl border p-4 ${check.brokenAt ? "border-error bg-error-soft text-error" : "border-accent bg-accent-soft text-fg"}`}>
          {check.brokenAt ? <ShieldAlert aria-hidden className="size-7 shrink-0" /> : <ShieldCheck aria-hidden className="text-accent size-7 shrink-0" />}
          <div>
            <p className="text-lg font-semibold">
              {check.brokenAt ? <><T en="The history has been tampered with at entry" bn="History-তে কেউ হাত দিয়েছে, নম্বর" /> #{check.brokenAt}</> : <><T en="History is intact: every entry checked," bn="History অক্ষত: সব লেখা যাচাই হয়েছে," /> {check.total}</>}
            </p>
            <p className="text-sm"><T en="Latest seal" bn="সর্বশেষ সিল" />: <code>#{check.total} {check.seal.slice(0, 16)}</code></p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className={card}>
            <p className="font-semibold"><T en="Public forms" bn="Public form" /></p>
            <p className="text-fg-muted mt-1 text-sm">{pausedUntil ? <><T en="Paused until" bn="বন্ধ আছে" /> {when(new Date(pausedUntil).toISOString())}</> : <T en="Open" bn="খোলা আছে" />}</p>
            <form action={pauseFormsAction} className="mt-3">
              <input type="hidden" name="pause" value={pausedUntil ? "0" : "1"} />
              <button className={button}>{pausedUntil ? <T en="Open them now" bn="এখনই খুলুন" /> : <T en="Pause for 1 hour" bn="১ ঘণ্টা বন্ধ করুন" />}</button>
            </form>
          </div>
          <div className={card}>
            <p className="font-semibold"><T en="Email alerts" bn="Email সতর্কবার্তা" /></p>
            <p className="text-fg-muted mt-1 text-sm">{emailConfigured() ? <T en="On: each new enquiry, urgent security alerts, and a summary at 9 every morning." bn="চালু: প্রতিটা নতুন enquiry, জরুরি সতর্কবার্তা, আর প্রতিদিন সকাল ৯টায় সারাংশ।" /> : <T en="Off: set RESEND_API_KEY and SECURITY_ALERT_EMAIL on the server. Alerts still appear here." bn="বন্ধ: server-এ RESEND_API_KEY আর SECURITY_ALERT_EMAIL বসাতে হবে। সতর্কবার্তা এখানে দেখা যাবে।" />}</p>
            {emailConfigured() && (
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={testEmailAction}><button className={button}><T en="Send a test" bn="পরীক্ষামূলক email পাঠান" /></button></form>
                <form action={sendSummaryAction}><button className={button}><T en="Send today's summary" bn="আজকের সারাংশ পাঠান" /></button></form>
              </div>
            )}
          </div>
          <div className={card}>
            <p className="font-semibold"><T en="Blocked addresses" bn="আটকানো ঠিকানা" /> ({blocked.length})</p>
            {!blocked.length && <p className="text-fg-muted mt-1 text-sm"><T en="None" bn="কেউ নেই" /></p>}
            {blocked.map((b) => (
              <form key={b.ip} action={unblockAction} className="mt-2 flex items-center justify-between gap-2 text-sm">
                <span>{b.ip} <span className="text-fg-subtle">({b.why})</span></span>
                <input type="hidden" name="ip" value={b.ip} />
                <button className={button}><T en="Unblock" bn="ছাড়ুন" /></button>
              </form>
            ))}
          </div>
        </div>

        <nav className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link key={t.key} href={`/admin/security?tab=${t.key}`} className={`rounded-lg px-4 py-2.5 font-semibold ${t.key === tab.key ? "bg-accent text-accent-foreground" : "border-border-strong border"}`}>
              <T en={t.en} bn={t.bn} />
            </Link>
          ))}
        </nav>

        {!list.length && <p className="text-fg-muted"><T en="Nothing here yet." bn="এখনো কিছু নেই।" /></p>}

        {tab.key === "alerts" ? (
          <ul className="flex flex-col gap-3">
            {list.map((r) => (
              <li key={r.seq} className={`bg-surface-raised rounded-xl border p-4 ${r.alert!.level === 3 ? "border-error" : "border-border"}`}>
                <p className="font-semibold">{r.alert!.level === 3 && <span className="text-error"><T en="URGENT · " bn="জরুরি · " /></span>}<T en={r.alert!.title[0]} bn={r.alert!.title[1]} /></p>
                <p className="text-sm"><T en="Why: " bn="কেন: " /><T en={r.alert!.reason[0]} bn={r.alert!.reason[1]} /></p>
                <p className="text-sm"><T en="Done: " bn="System কী করেছে: " /><T en={r.alert!.done[0]} bn={r.alert!.done[1]} /></p>
                <p className="text-fg-subtle mt-1 text-sm">{when(r.at)} · {who(r.actor)} · {r.ip ?? "—"} · {deviceName(r.device)}</p>
              </li>
            ))}
          </ul>
        ) : (
          !!list.length && (
            <div className="overflow-x-auto">
              <table className="border-border w-full border text-sm [&_td]:border [&_td]:border-[var(--color-border)] [&_td]:p-2 [&_td]:align-top [&_th]:border [&_th]:border-[var(--color-border)] [&_th]:p-2">
                <thead className="bg-surface">
                  <tr>
                    <th>#</th><th><T en="When" bn="কখন" /></th><th><T en="Who" bn="কে" /></th><th><T en="What" bn="কী" /></th>
                    {tab.key === "changes" ? <><th><T en="Record" bn="কোন তথ্য" /></th><th><T en="Before → after" bn="আগে → পরে" /></th></> : <th><T en="Account" bn="Account" /></th>}
                    <th><T en="Device and address" bn="Device ও ঠিকানা" /></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.seq}>
                      <td>{r.seq}</td>
                      <td className="whitespace-nowrap">{when(r.at)}</td>
                      <td>{who(r.actor)}</td>
                      <td>{ACTIONS[r.action] ? <T en={ACTIONS[r.action][0]} bn={ACTIONS[r.action][1]} /> : r.action}</td>
                      {tab.key === "changes" ? (
                        <><td>{r.model ?? "—"}<span className="text-fg-subtle block text-xs">{r.recordId}</span></td><td className="min-w-56 max-w-xl"><Change row={r} /></td></>
                      ) : (
                        <td>{(r.after as { account?: string } | undefined)?.account ?? (r.recordId ? who(r.recordId) : "—")}</td>
                      )}
                      <td>{deviceName(r.device)}<span className="text-fg-subtle block text-xs">{r.ip}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
        {matching.length > take && <Link href={`/admin/security?tab=${tab.key}&show=${take + 500}`} className={`${button} self-center`}><T en="Show older" bn="আরও পুরনো দেখুন" /></Link>}
      </div>
    </>
  );
}
