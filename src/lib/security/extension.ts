import "server-only";
import type { PrismaClient } from "@prisma/client";
import { appendToLedger, recentRows, type LedgerBody } from "./ledger";
import { raiseAlert, type Alert } from "./alerts";

/**
 * Every write in the app goes through this client, so no feature can forget to record what it added, changed or removed.
 */

/** Counters and visitor statistics, not business records. */
const SKIP = new Set(["RateLimitAttempt", "SiteVisit", "SpeedSample", "PortalInstallEvent", "PushSubscription", "SecurityLedger"]);
const WRITES = new Set(["create", "createMany", "createManyAndReturn", "update", "updateMany", "upsert", "delete", "deleteMany"]);
const SECRET_KEY = /(hash|password|secret|token|^pin|p256dh)/i;
const TRIVIAL = new Set(["updatedAt", "updatedBy", "lastLoginAt"]);
const MONEY_MODELS = new Set(["CustomerPayment", "ContributionPayment", "ProjectExpense", "ContractorPayment", "Purchase", "Sale", "Voucher", "OwnerContribution"]);
const BIG_CHANGE = 100_000;

type Plain = Record<string, unknown>;

/** Hides secrets and keeps long values short. */
function scrub(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return value.length > 400 ? `${value.slice(0, 400)}…` : value;
  if (value instanceof Date) return value.toISOString();
  if (!value || typeof value !== "object") return value;
  if (depth > 4) return "…";
  if (Array.isArray(value)) return value.length > 20 ? [...value.slice(0, 20).map((v) => scrub(v, depth + 1)), `…+${value.length - 20}`] : value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_KEY.test(k) ? "(hidden)" : scrub(v, depth + 1)]));
}

/** Several records at once, keyed by id so each one stays readable (the first 100). */
const byId = (rows: unknown): Plain | undefined => {
  const list = (Array.isArray(rows) ? rows : rows ? [rows] : []).slice(0, 100);
  return list.length ? Object.fromEntries(list.map((r, i) => [String((r as Plain).id ?? i + 1), unwrap(r)])) : undefined;
};

/** Most models keep everything in `data`; the few real tables are used as they are. */
const unwrap = (row: unknown): Plain | undefined => {
  if (!row || typeof row !== "object") return undefined;
  const r = row as Plain;
  return r.data && typeof r.data === "object" ? (r.data as Plain) : r;
};

export async function requestContext(): Promise<{ actor: string; ip?: string; device?: string }> {
  try {
    const { cookies, headers } = await import("next/headers");
    const { SESSION_COOKIE_NAME, verifySessionToken } = await import("@/lib/auth/session");
    const [jar, head] = [await cookies(), await headers()];
    const token = jar.get(SESSION_COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;
    return {
      actor: session?.sub ?? "website",
      // The host's own header can't be faked by the visitor; x-forwarded-for is the fallback.
      ip: head.get("x-nf-client-connection-ip") ?? head.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined,
      device: head.get("user-agent")?.slice(0, 200) ?? undefined,
    };
  } catch {
    return { actor: "system" };
  }
}

const amountOf = (row?: Plain) => {
  for (const key of ["amount", "total", "price", "agreedPrice", "payableAmount"]) {
    const v = (row?.[key] as { amount?: unknown } | undefined)?.amount;
    if (typeof v === "number") return v;
  }
  return undefined;
};

/** Which changes are worth waking someone for. */
function judge(entry: LedgerBody): Alert | null {
  const before = entry.before as Plain | undefined;
  const after = entry.after as Plain | undefined;
  const alert = (level: 1 | 2 | 3, code: string, title: [string, string], reason: [string, string]): Alert => ({ level, code, title, reason, done: ["Recorded in the history. Nothing was blocked.", "History-তে লিখে রাখা হয়েছে। কিছু আটকানো হয়নি।"] });

  if (entry.action === "system.backup.restore") return alert(3, "restore", ["A backup was restored", "একটি backup restore করা হয়েছে"], ["Restoring replaces all current data.", "Restore করলে এখনকার সব তথ্য বদলে যায়।"]);
  if (entry.action.startsWith("system.demo-data")) return alert(3, "demo-wipe", ["Data was wiped with Remove demo data", "Remove demo data দিয়ে তথ্য মোছা হয়েছে"], ["This removes records in bulk and cannot be undone.", "এতে একসাথে অনেক তথ্য মুছে যায়, ফেরানো যায় না।"]);
  if (/^system\.backup\.(download|export)/.test(entry.action)) return alert(2, "backup", ["The whole database was downloaded", "পুরো database download করা হয়েছে"], ["A backup contains every client and money record.", "Backup-এ সব গ্রাহক ও টাকার তথ্য থাকে।"]);
  if (entry.model === "User" && entry.action === "update" && before?.role !== after?.role && after?.role) return alert(3, "role", ["A user's role was changed", "কারও role বদলানো হয়েছে"], [`Role ${String(before?.role)} → ${String(after.role)}.`, `Role ${String(before?.role)} → ${String(after.role)}।`]);
  if (entry.model === "User" && entry.action === "create" && typeof after?.role === "string" && /admin|manager|director/.test(after.role)) return alert(2, "new-staff", ["A new staff account was created", "নতুন staff account খোলা হয়েছে"], [`Role: ${after.role}.`, `Role: ${after.role}।`]);
  if ((entry.model === "Credential") && entry.action !== "create") return alert(2, "password", ["A password was changed", "একটি password বদলানো হয়েছে"], ["If this was not expected, someone may have taken over an account.", "আপনি না করে থাকলে কেউ account দখল করে থাকতে পারে।"]);
  if (entry.action === "deleteMany" && (entry.count ?? 0) >= 10) return alert(3, "mass-delete", ["Many records were deleted at once", "একসাথে অনেক তথ্য মোছা হয়েছে"], [`${entry.count} ${entry.model} records in one go.`, `একবারে ${entry.count}টি ${entry.model} মোছা হয়েছে।`]);
  if (entry.model && MONEY_MODELS.has(entry.model)) {
    const was = amountOf(before);
    const now = amountOf(after);
    if (entry.action === "delete" || entry.action === "deleteMany") return alert(2, "money-delete", ["A money record was deleted", "টাকার একটি তথ্য মোছা হয়েছে"], [`${entry.model}, amount ${was ?? "?"}.`, `${entry.model}, টাকা ${was ?? "?"}।`]);
    if (entry.action === "update" && was !== undefined && now !== undefined && Math.abs(now - was) >= BIG_CHANGE) return alert(2, "money-change", ["A large amount was changed", "টাকার অঙ্কে বড় পরিবর্তন"], [`${entry.model}: ${was} → ${now}.`, `${entry.model}: ${was} → ${now}।`]);
  }
  return null;
}

async function record(base: PrismaClient, entry: LedgerBody) {
  await appendToLedger(base, entry);
  const found = judge(entry);
  if (found) await raiseAlert(base, found, entry);
  if (entry.action === "delete") {
    const since = new Date(Date.now() - 600_000).toISOString();
    const recent = await recentRows(base, 60);
    if (recent.filter((r) => r.actor === entry.actor && r.action === "delete" && r.at > since).length >= 10) {
      await raiseAlert(base, { level: 3, code: "many-deletes", title: ["Someone is deleting a lot", "কেউ অনেক তথ্য মুছছেন"], reason: ["10 or more records deleted within 10 minutes.", "১০ মিনিটে ১০টি বা বেশি তথ্য মোছা হয়েছে।"], done: ["Recorded. Check who it is and suspend the account if needed.", "লিখে রাখা হয়েছে। কে করছেন দেখে দরকার হলে account বন্ধ করুন।"] }, entry);
    }
  }
}

/** Writing the history must never delay or undo the person's own work, so it finishes after the response. */
async function later(work: () => Promise<void>, canWait: boolean) {
  const done = work().catch((error) => console.error("Security history failed:", (error as Error).message));
  try {
    const { after } = await import("next/server");
    after(() => done);
  } catch {
    // Inside a transaction the write can only happen after it commits, so waiting here would stall both.
    if (canWait) await done;
  }
}

export function withLedger(base: PrismaClient): PrismaClient {
  const extended = base.$extends({
    query: {
      $allModels: {
        async $allOperations(params) {
          const { model, operation, args, query } = params;
          if (model === "SecurityLedger" && operation !== "create" && WRITES.has(operation)) throw new Error("The security history cannot be changed or deleted.");
          if (!WRITES.has(operation) || SKIP.has(model)) return query(args);

          const a = args as { where?: Plain; data?: unknown; create?: unknown; update?: unknown };
          // Inside an interactive transaction, reading first would step outside it, so only the new value is kept there.
          // A list of operations has not started yet, so reading first is safe.
          const inTransaction = (params as { __internalParams?: { transaction?: { kind?: string } } }).__internalParams?.transaction?.kind === "itx";
          let before: Plain | undefined;
          if (!inTransaction) {
            const delegate = (base as unknown as Record<string, { findUnique: (x: unknown) => Promise<unknown>; findMany: (x: unknown) => Promise<unknown> }>)[model[0].toLowerCase() + model.slice(1)];
            if (operation === "update" || operation === "delete" || operation === "upsert") before = unwrap(await delegate.findUnique({ where: a.where }).catch(() => null));
            // What is about to be removed or overwritten in bulk.
            if (operation === "deleteMany" || operation === "updateMany") before = byId(await delegate.findMany({ where: a.where, take: 100 }).catch(() => null));
          }

          const result = await query(args);

          const many = operation.includes("Many");
          const count = many ? ((result as { count?: number; length?: number }).count ?? (result as unknown[]).length ?? 0) : undefined;
          if (many && !count) return result;
          let after = operation === "delete" || operation === "deleteMany" ? undefined : operation === "updateMany" ? unwrap(a.data) ?? (a.data as Plain) : many ? byId(a.data) : unwrap(result);
          if (operation === "delete") before ??= unwrap(result);

          let action: string = operation === "upsert" ? (before ? "update" : "create") : operation === "createMany" || operation === "createManyAndReturn" ? "createMany" : operation;
          // Only what actually changed.
          if (action === "update" && before && after) {
            const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => JSON.stringify(before![k]) !== JSON.stringify(after![k]));
            if (keys.every((k) => TRIVIAL.has(k))) return result;
            const pick = (row: Plain) => Object.fromEntries(keys.map((k) => [k, row[k]]));
            [before, after] = [pick(before), pick(after)];
          }

          const context = await requestContext();
          let kind: LedgerBody["kind"] = "change";
          let recordId = String((unwrap(result) as Plain | undefined)?.id ?? a.where?.id ?? a.where?.userId ?? "");
          let actor = context.actor;
          // The app's own activity notes: keep their meaning ("auth.login") instead of "a note was added".
          if (model === "AuditLog" && action === "create" && after) {
            action = String(after.action);
            kind = action.startsWith("auth.") ? "signin" : "event";
            recordId = String(after.entityId ?? "");
            if (typeof after.actorUserId === "string") actor = after.actorUserId;
            after = after.newValue as Plain | undefined;
            before = undefined;
          }

          const entry: LedgerBody = { at: new Date().toISOString(), kind, ...context, actor, action, model: model === "AuditLog" ? undefined : model, recordId: recordId || undefined, before: scrub(before), after: scrub(after), count };
          await later(() => record(base, entry), !inTransaction);
          return result;
        },
      },
    },
  });
  return extended as unknown as PrismaClient;
}
