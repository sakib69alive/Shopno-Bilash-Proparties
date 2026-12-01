"use client";

import { AlertTriangle, CheckCircle2, FolderOpen, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { backupNow, chooseBackupFolder, resumeAutoBackup, setAutoBackupEnabled } from "@/lib/localBackup/engine";
import { useAutoBackupStatus } from "./AutoBackupWatcher";

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }) : "not yet");

/** Settings for the automatic backup to this device: pick the folder once, then it saves by itself after every change. */
export function AutoBackupPanel() {
  const s = useAutoBackupStatus();
  return (
    <section className="border-border-strong bg-surface-raised flex flex-col gap-4 rounded-lg border p-5">
      <div>
        <h2 className="text-h3">Automatic backup to this device</h2>
        <p className="text-body-sm text-fg-muted mt-1">
          Every time anything changes in the admin panel, a fresh copy is saved into a folder on this computer — organised by year, month and day, with an index page that lists what changed and at what time. A full copy with photos and documents is added once a week. Keep this admin page open in Chrome or Edge on your computer for it to run.
        </p>
      </div>

      {!s.supported && (
        <div role="note" className="bg-warning-soft text-warning flex items-start gap-2.5 rounded-md px-3.5 py-3">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="text-body-sm">This browser can't save into a folder (phones can't). Turn it on below and each backup will download as a file instead. For the neat month-by-month folders, open the admin panel in Chrome or Edge on your computer.</p>
        </div>
      )}

      <dl className="text-body-sm grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-fg-muted">Status</dt>
        <dd className="font-medium">{s.enabled ? (s.needsPermission ? "Paused — needs your tap" : "On") : "Off"}</dd>
        {s.supported && (<><dt className="text-fg-muted">Folder</dt><dd className="break-words">{s.folderName ?? "not chosen"}</dd></>)}
        <dt className="text-fg-muted">Last backup</dt><dd>{when(s.lastSavedAt)}</dd>
        <dt className="text-fg-muted">Last full copy</dt><dd>{when(s.lastFullAt)}</dd>
      </dl>

      {s.error && (
        <div role="alert" className="bg-error-soft text-error flex items-start gap-2.5 rounded-md px-3.5 py-3">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="text-body-sm">{s.error}</p>
        </div>
      )}
      {!s.error && s.message && (
        <div role="status" className="bg-success-soft text-success flex items-start gap-2.5 rounded-md px-3.5 py-3">
          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="text-body-sm">{s.message}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {s.supported && (
          <Button size="sm" onClick={() => void chooseBackupFolder()}>
            <FolderOpen aria-hidden className="size-4" />
            {s.folderName ? "Change folder" : "Choose backup folder"}
          </Button>
        )}
        {s.enabled && s.needsPermission && <Button size="sm" onClick={() => void resumeAutoBackup()}>Allow again</Button>}
        {s.enabled && (
          <Button size="sm" variant="outline" disabled={s.busy} onClick={() => void backupNow()}>
            {s.busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <RefreshCw aria-hidden className="size-4" />}
            Back up now
          </Button>
        )}
        {!s.supported && !s.enabled && <Button size="sm" onClick={() => void setAutoBackupEnabled(true)}>Turn on (download files)</Button>}
        {s.enabled && <Button size="sm" variant="outline" onClick={() => void setAutoBackupEnabled(false)}>Turn off</Button>}
      </div>
    </section>
  );
}
