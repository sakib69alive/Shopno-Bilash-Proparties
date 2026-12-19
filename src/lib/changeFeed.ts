import "server-only";
import { auditLogRepository } from "@/features/audit/repository";
import { userRepository } from "@/features/users/repository";

/** Not data changes: sign-ins, someone only looking at a page, and the backup system's own bookkeeping (which must never trigger another backup). */
const NOISE = /^(auth\.|system\.backup|.*\.portalView$|.*\.view$)/;

export interface ChangeEvent {
  id: string;
  at: string;
  by: string;
  action: string;
  entityType: string;
  entityId: string;
  projectId?: string;
  before?: string;
  after?: string;
}

export interface ChangeFeed {
  events: ChangeEvent[];
  /** Time of the newest real change in the audit log, whether or not it is in `events`. */
  latest: string | null;
  truncated: boolean;
}

const clip = (value: unknown) => {
  if (value === undefined || value === null) return undefined;
  const text = JSON.stringify(value);
  return text.length > 600 ? `${text.slice(0, 600)}…` : text;
};

/** Every real change after `since` (oldest first, at most 300), read from the append-only audit log. With no `since`, only the newest one — enough to learn where "now" is. */
export async function getChangeFeed(since: string): Promise<ChangeFeed> {
  const [logs, users] = await Promise.all([auditLogRepository.list(), userRepository.list()]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  const all = logs.filter((l) => !NOISE.test(l.action)).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const fresh = since ? all.filter((l) => l.occurredAt > since) : all.slice(-1);
  const events = fresh.slice(0, 300).map((l) => ({
    id: l.id,
    at: l.occurredAt,
    by: names.get(l.actorUserId) ?? "Unknown",
    action: l.action,
    entityType: l.entityType,
    entityId: l.entityId,
    projectId: l.projectId,
    before: clip(l.previousValue),
    after: clip(l.newValue),
  }));
  return { events, latest: all.length ? all[all.length - 1].occurredAt : null, truncated: fresh.length > events.length };
}

/** Plain-text version for `what-changed.txt` inside each backup zip — Dhaka time, so it reads the same as the clock on the wall. */
export function describeChanges(events: ChangeEvent[], since: string): string {
  const fmt = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "medium" });
  const lines = [
    "Shopno Bilash Properties — what changed in this backup",
    `Backup taken: ${fmt(new Date().toISOString())} (Dhaka time)`,
    since ? `Changes since the previous backup: ${fmt(since)}` : "First backup — no earlier backup to compare with.",
    "",
  ];
  if (events.length === 0) lines.push("No changes recorded since the previous backup.");
  for (const e of events) {
    lines.push(`${fmt(e.at)}  |  ${e.by}  |  ${e.action}  |  ${e.entityType} ${e.entityId}`);
    if (e.before) lines.push(`    before: ${e.before}`);
    if (e.after) lines.push(`    after:  ${e.after}`);
  }
  return lines.join("\n");
}
