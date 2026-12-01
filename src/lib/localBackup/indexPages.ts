/** Self-contained HTML pages for the backup folder — open in any browser, no internet needed. */

export interface LoggedEvent {
  at: string;
  by: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: string;
  after?: string;
}

export interface LoggedBackup {
  at: string;
  /** Path of the data snapshot, relative to the month folder. */
  snapshot: string;
  /** Path of the full (with photos/documents) backup taken at the same time, if any. */
  full?: string;
  note?: string;
  events: LoggedEvent[];
}

export interface MonthLog {
  month: string; // 2026-12
  label: string; // December 2026
  backups: LoggedBackup[];
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const linkPath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

const dhaka = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", ...opts });
export const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

/** "unit.status.update" → "Unit · status · update" */
export function humanAction(action: string) {
  const [head, ...rest] = action.split(".");
  return [head.charAt(0).toUpperCase() + head.slice(1), ...rest].join(" · ").replace(/([a-z])([A-Z])/g, "$1 $2");
}

const STYLE = `body{font:15px/1.5 system-ui,Segoe UI,sans-serif;margin:0;background:#f6f5f2;color:#1c1b19}main{max-width:860px;margin:0 auto;padding:20px 14px 60px}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 8px;padding-top:8px;border-top:1px solid #d8d5cd}p.sub{color:#6b675e;margin:0 0 16px}.card{background:#fff;border:1px solid #e1ded6;border-radius:12px;padding:12px 14px;margin:8px 0}.t{font-weight:600}.m{color:#6b675e;font-size:13px}a{color:#0b6b57}ul{margin:6px 0 0;padding-left:18px}li{margin:3px 0}details{margin-top:4px}pre{white-space:pre-wrap;word-break:break-word;background:#f3f1ec;padding:8px;border-radius:8px;font-size:12px}.pill{display:inline-block;background:#e4f1ec;color:#0b6b57;border-radius:99px;padding:1px 9px;font-size:12px;margin-left:6px}`;

function shell(title: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body><main>${body}</main></body></html>`;
}

export function monthIndexHtml(log: MonthLog): string {
  const sorted = [...log.backups].sort((a, b) => b.at.localeCompare(a.at));
  const days = new Map<string, LoggedBackup[]>();
  for (const b of sorted) days.set(dayKey(b.at), [...(days.get(dayKey(b.at)) ?? []), b]);
  const eventCount = log.backups.reduce((n, b) => n + b.events.length, 0);

  let body = `<h1>${esc(log.label)}</h1><p class="sub">${log.backups.length} backup${log.backups.length === 1 ? "" : "s"} · ${eventCount} change${eventCount === 1 ? "" : "s"} · times are Dhaka time · <a href="../../INDEX.html">All months</a></p>`;
  for (const [day, items] of days) {
    body += `<h2>${esc(dhaka(items[0].at, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</h2>`;
    for (const b of items) {
      const time = dhaka(b.at, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
      body += `<div class="card"><div class="t">${esc(time)}<span class="pill">${b.events.length} change${b.events.length === 1 ? "" : "s"}</span></div>`;
      body += `<div class="m"><a href="${linkPath(b.snapshot)}">Data backup (.zip)</a>${b.full ? ` · <a href="${linkPath(b.full)}">Full backup with photos &amp; documents</a>` : ""}${b.note ? ` · ${esc(b.note)}` : ""}</div>`;
      if (b.events.length) {
        body += "<ul>";
        for (const e of b.events) {
          const detail = e.before || e.after ? `<details><summary class="m">details</summary><pre>${e.before ? `before: ${esc(e.before)}\n` : ""}${e.after ? `after:  ${esc(e.after)}` : ""}</pre></details>` : "";
          body += `<li><span class="m">${esc(dhaka(e.at, { hour: "2-digit", minute: "2-digit", hour12: true }))} · ${esc(e.by)}</span> — ${esc(humanAction(e.action))} <span class="m">(${esc(e.entityType)} ${esc(e.entityId.slice(0, 8))})</span>${detail}</li>`;
        }
        body += "</ul>";
      }
      body += "</div>";
    }
  }
  if (log.backups.length === 0) body += `<p class="m">No backups yet this month.</p>`;
  return shell(`${log.label} — backups`, body);
}

export interface MonthSummary {
  month: string;
  label: string;
  /** Folder path from the backup root, e.g. "2026/2026-12 December". */
  folder: string;
  backups: number;
  changes: number;
  lastAt?: string;
  recent: LoggedEvent[];
}

export function rootIndexHtml(months: MonthSummary[]): string {
  const sorted = [...months].sort((a, b) => b.month.localeCompare(a.month));
  const total = sorted.reduce((n, m) => n + m.changes, 0);
  let body = `<h1>Shopno Bilash Properties — backups</h1><p class="sub">Saved automatically whenever something changes in the admin panel. ${sorted.length} month${sorted.length === 1 ? "" : "s"} · ${total} change${total === 1 ? "" : "s"} recorded. Newest first.</p>`;
  for (const m of sorted) {
    body += `<div class="card"><div class="t"><a href="${linkPath(`${m.folder}/Month index.html`)}">${esc(m.label)}</a><span class="pill">${m.backups} backups</span><span class="pill">${m.changes} changes</span></div>`;
    if (m.lastAt) body += `<div class="m">Last backup: ${esc(dhaka(m.lastAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }))}</div>`;
    if (m.recent.length) {
      body += "<ul>";
      for (const e of m.recent) body += `<li><span class="m">${esc(dhaka(e.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }))} · ${esc(e.by)}</span> — ${esc(humanAction(e.action))}</li>`;
      body += "</ul>";
    }
    body += "</div>";
  }
  if (sorted.length === 0) body += `<p class="m">Nothing yet.</p>`;
  return shell("Shopno Bilash — backups", body);
}

export const README_TEXT = `SHOPNO BILASH PROPERTIES — AUTOMATIC BACKUPS
=============================================

Open INDEX.html (double-click) to see every month, and what changed in each.

How this folder is organised
  <year>/<year-month Name>/
      Month index.html     what changed this month, day by day, with times
      changes.json         the same list, for computers
      <DD Weekday>/        one folder per day
          HH-MM-SS data backup.zip     all records as of that moment
      Full backups/        weekly copy that also holds photos and documents

Each .zip contains data.json (every record), manifest.json, and what-changed.txt
(what changed since the previous backup, with time and who did it).

To restore: Admin panel > Settings > Backup & Restore > pick one of the .zip files.

Please do not rename or move the files inside month folders — the index pages link to them.
`;
