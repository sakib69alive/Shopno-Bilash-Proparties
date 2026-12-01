"use client";

import { README_TEXT, monthIndexHtml, rootIndexHtml, type LoggedBackup, type LoggedEvent, type MonthLog, type MonthSummary } from "./indexPages";

/**
 * Auto-backup to the admin's own device. A browser can't write to a disk silently, so the admin picks one folder once
 * (File System Access API — Chrome/Edge on a computer); the permission is remembered. While the admin panel is open
 * the engine asks the server "anything changed?" every 20 s, and on a change it saves a fresh data snapshot into
 * `<year>/<month>/<day>/`, files the change list in that month's log, and rebuilds the index pages. A full copy with
 * photos and documents is added once a week. Where folders aren't supported (phones) it falls back to downloading the zip.
 */

const POLL_MS = 20_000;
const QUIET_MS = 20_000; // wait for a burst of edits to finish before snapshotting
const FULL_EVERY_MS = 7 * 86_400_000;
const FALLBACK_MIN_GAP_MS = 10 * 60_000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export interface AutoBackupStatus {
  supported: boolean;
  enabled: boolean;
  folderName?: string;
  needsPermission: boolean;
  busy: boolean;
  lastSavedAt?: string;
  lastFullAt?: string;
  message?: string;
  error?: string;
}

interface Stored {
  dir?: FileSystemDirectoryHandle;
  enabled?: boolean;
  marker?: string;
  lastSavedAt?: string;
  lastFullAt?: string;
  lastFolderName?: string;
}

// ---- tiny IndexedDB key/value store (a directory handle can't go in localStorage) ----
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("shopno-auto-backup", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const r = db.transaction("kv").objectStore("kv").get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  });
}
async function kvSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
const load = async (): Promise<Stored> => (await kvGet<Stored>("state")) ?? {};
const save = async (patch: Partial<Stored>) => kvSet("state", { ...(await load()), ...patch });

// ---- permission helpers (not in every TS DOM lib) ----
type PermHandle = FileSystemDirectoryHandle & {
  queryPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(o: { mode: "readwrite" }): Promise<PermissionState>;
};
const hasPicker = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

// ---- state + subscription ----
let status: AutoBackupStatus = { supported: false, enabled: false, needsPermission: false, busy: false };
const listeners = new Set<() => void>();
function setStatus(patch: Partial<AutoBackupStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}
export const subscribeAutoBackup = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const getAutoBackupStatus = () => status;
const SERVER_STATUS: AutoBackupStatus = { supported: false, enabled: false, needsPermission: false, busy: false };
export const getServerStatus = () => SERVER_STATUS;

// ---- folder helpers ----
async function sub(root: FileSystemDirectoryHandle, ...names: string[]) {
  let dir = root;
  for (const n of names) dir = await dir.getDirectoryHandle(n, { create: true });
  return dir;
}
async function writeFile(dir: FileSystemDirectoryHandle, name: string, data: Blob | string) {
  const handle = await dir.getFileHandle(name, { create: true });
  const w = await handle.createWritable();
  await w.write(data);
  await w.close();
}
async function readText(dir: FileSystemDirectoryHandle, name: string): Promise<string | null> {
  try {
    return await (await (await dir.getFileHandle(name)).getFile()).text();
  } catch {
    return null;
  }
}

function dhakaParts(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(d).map((x) => [x.type, x.value]),
  ) as Record<string, string>;
  return { y: p.year, m: p.month, d: p.day, hh: p.hour, mm: p.minute, ss: p.second, wd: p.weekday };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(res.status === 403 ? "This account isn't allowed to back up." : `Server said ${res.status}`);
  return res.json() as Promise<T>;
}
async function fetchZip(mode: "data" | "full", since: string): Promise<Blob> {
  const res = await fetch(`/api/admin/backup?mode=${mode}&since=${encodeURIComponent(since)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`The ${mode} backup couldn't be built (server said ${res.status}).`);
  return res.blob();
}

interface Feed {
  events: (LoggedEvent & { id: string })[];
  latest: string | null;
  truncated: boolean;
}

/** Rebuilds the root INDEX.html from every month's changes.json already on disk. */
async function rebuildRootIndex(root: FileSystemDirectoryHandle) {
  const months: MonthSummary[] = [];
  // @ts-expect-error — async iteration of directory handles isn't in every TS DOM lib yet
  for await (const [yearName, yearHandle] of root.entries() as AsyncIterable<[string, FileSystemHandle]>) {
    if (yearHandle.kind !== "directory" || !/^\d{4}$/.test(yearName)) continue;
    // @ts-expect-error — same as above
    for await (const [monthName, monthHandle] of (yearHandle as FileSystemDirectoryHandle).entries() as AsyncIterable<[string, FileSystemHandle]>) {
      if (monthHandle.kind !== "directory") continue;
      const text = await readText(monthHandle as FileSystemDirectoryHandle, "changes.json");
      if (!text) continue;
      try {
        const log = JSON.parse(text) as MonthLog;
        const events = log.backups.flatMap((b) => b.events).sort((a, b) => b.at.localeCompare(a.at));
        months.push({ month: log.month, label: log.label, folder: `${yearName}/${monthName}`, backups: log.backups.length, changes: events.length, lastAt: log.backups.map((b) => b.at).sort().pop(), recent: events.slice(0, 5) });
      } catch {
        /* an unreadable month log is skipped, never fatal */
      }
    }
  }
  await writeFile(root, "INDEX.html", rootIndexHtml(months));
}

/** Writes one backup (data snapshot, optional full copy, change log, indexes) into the chosen folder. */
async function writeToFolder(root: FileSystemDirectoryHandle, feed: Feed, since: string, withFull: boolean): Promise<void> {
  const now = new Date();
  const t = dhakaParts(now);
  const iso = now.toISOString();
  const monthKey = `${t.y}-${t.m}`;
  const monthLabel = `${MONTHS[Number(t.m) - 1]} ${t.y}`;
  const monthFolderName = `${monthKey} ${MONTHS[Number(t.m) - 1]}`;
  const monthDir = await sub(root, t.y, monthFolderName);

  const dayFolder = `${t.d} ${t.wd}`;
  const dayDir = await sub(monthDir, dayFolder);
  const snapName = `${t.hh}-${t.mm}-${t.ss} data backup.zip`;
  await writeFile(dayDir, snapName, await fetchZip("data", since));

  let fullPath: string | undefined;
  if (withFull) {
    const fullDir = await sub(monthDir, "Full backups");
    const fullName = `${t.y}-${t.m}-${t.d} ${t.hh}-${t.mm}-${t.ss} full backup.zip`;
    await writeFile(fullDir, fullName, await fetchZip("full", since));
    fullPath = `Full backups/${fullName}`;
  }

  const existing = await readText(monthDir, "changes.json");
  let log: MonthLog = { month: monthKey, label: monthLabel, backups: [] };
  try {
    if (existing) log = JSON.parse(existing) as MonthLog;
  } catch {
    /* start a fresh log rather than lose the backup */
  }
  const entry: LoggedBackup = {
    at: iso,
    snapshot: `${dayFolder}/${snapName}`,
    full: fullPath,
    note: since ? (feed.truncated ? "More than 300 changes — showing the first 300" : undefined) : "First backup",
    events: feed.events.map(({ at, by, action, entityType, entityId, before, after }) => ({ at, by, action, entityType, entityId, before, after })),
  };
  log.backups.push(entry);
  await writeFile(monthDir, "changes.json", JSON.stringify(log, null, 2));
  await writeFile(monthDir, "Month index.html", monthIndexHtml(log));
  if (!(await readText(root, "README.txt"))) await writeFile(root, "README.txt", README_TEXT);
  await rebuildRootIndex(root);
}

async function downloadFallback(since: string) {
  const t = dhakaParts(new Date());
  const blob = await fetchZip("data", since);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Shopno-Bilash_${t.y}-${t.m}-${t.d}_${t.hh}-${t.mm}-${t.ss}_data-backup.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

let running = false;

/** One pass: look for changes and back up if there are any. `force` skips the quiet-period wait and backs up even with no changes. */
export async function runAutoBackup(force = false): Promise<void> {
  if (running) return;
  const state = await load();
  if (!state.enabled) return;
  running = true;
  try {
    let root: FileSystemDirectoryHandle | undefined;
    if (hasPicker()) {
      if (!state.dir) {
        setStatus({ needsPermission: true, message: "Choose a backup folder to start." });
        return;
      }
      const perm = await (state.dir as PermHandle).queryPermission({ mode: "readwrite" });
      if (perm !== "granted") {
        setStatus({ needsPermission: true, message: "Tap to let the backup keep saving to your folder." });
        return;
      }
      root = state.dir;
    }
    setStatus({ needsPermission: false, error: undefined });

    const since = state.marker ?? "";
    const feed = await fetchJson<Feed>(`/api/admin/backup/changes?since=${encodeURIComponent(since)}`);
    const fullDue = !!root && (!state.lastFullAt || Date.now() - new Date(state.lastFullAt).getTime() > FULL_EVERY_MS);
    const changed = since ? feed.events.length > 0 : true; // no marker = first ever backup
    if (!force && !changed && !fullDue) return;
    if (!force && changed && since) {
      const newest = new Date(feed.events[feed.events.length - 1].at).getTime();
      if (Date.now() - newest < QUIET_MS) return; // still editing — next poll
    }
    if (!root && !force && state.lastSavedAt && Date.now() - new Date(state.lastSavedAt).getTime() < FALLBACK_MIN_GAP_MS) return;

    setStatus({ busy: true, message: "Saving a backup…" });
    const withFull = fullDue;
    if (root) await writeToFolder(root, feed, since, withFull);
    else await downloadFallback(since);

    const savedAt = new Date().toISOString();
    const newMarker = feed.events.length ? feed.events[feed.events.length - 1].at : feed.latest ?? since;
    await save({ marker: newMarker || savedAt, lastSavedAt: savedAt, ...(withFull ? { lastFullAt: savedAt } : {}) });
    setStatus({ busy: false, lastSavedAt: savedAt, lastFullAt: withFull ? savedAt : (await load()).lastFullAt, message: `Saved ${feed.events.length} change${feed.events.length === 1 ? "" : "s"}.` });
  } catch (e) {
    setStatus({ busy: false, error: e instanceof Error ? e.message : "Backup failed.", message: undefined });
  } finally {
    running = false;
    setStatus({ busy: false });
  }
}

/** Opens the folder picker (must be called from a tap) and turns auto-backup on. */
export async function chooseBackupFolder(): Promise<void> {
  const picker = (window as unknown as { showDirectoryPicker(o: { mode: "readwrite"; id: string }): Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
  try {
    const dir = await picker.call(window, { mode: "readwrite", id: "shopno-backups" });
    const root = await dir.getDirectoryHandle("Shopno Bilash Backups", { create: true });
    await save({ dir: root, enabled: true, lastFolderName: `${dir.name}\\Shopno Bilash Backups` });
    setStatus({ enabled: true, folderName: `${dir.name} › Shopno Bilash Backups`, needsPermission: false, error: undefined, message: undefined });
    await runAutoBackup(true);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    setStatus({ error: e instanceof Error ? e.message : "Couldn't open that folder." });
  }
}

/** Re-grants access to the remembered folder (must be called from a tap) and backs up right away. */
export async function resumeAutoBackup(): Promise<void> {
  const { dir } = await load();
  if (dir) {
    const perm = await (dir as PermHandle).requestPermission({ mode: "readwrite" });
    if (perm !== "granted") {
      setStatus({ error: "Access to the folder wasn't allowed." });
      return;
    }
  }
  setStatus({ needsPermission: false, error: undefined });
  await runAutoBackup(true);
}

export async function setAutoBackupEnabled(enabled: boolean): Promise<void> {
  await save({ enabled });
  setStatus({ enabled, needsPermission: false, message: enabled ? undefined : "Auto-backup is off." });
  if (enabled) await runAutoBackup(true);
}

export async function backupNow(): Promise<void> {
  await runAutoBackup(true);
}

let started = false;
/** Starts the 20-second watcher once per page load. Safe to call repeatedly. */
export function startAutoBackup(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void (async () => {
    try {
      const s = await load();
      setStatus({ supported: hasPicker(), enabled: !!s.enabled, folderName: s.lastFolderName?.replace("\\", " › "), lastSavedAt: s.lastSavedAt, lastFullAt: s.lastFullAt });
      await runAutoBackup();
    } catch {
      /* IndexedDB unavailable (private mode) — auto-backup simply stays off */
    }
  })();
  const tick = () => {
    if (document.visibilityState === "visible") void runAutoBackup();
  };
  window.setInterval(tick, POLL_MS);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("online", tick);
}
