"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DatabaseBackup } from "lucide-react";
import { getAutoBackupStatus, getServerStatus, resumeAutoBackup, startAutoBackup, subscribeAutoBackup } from "@/lib/localBackup/engine";

export function useAutoBackupStatus() {
  return useSyncExternalStore(subscribeAutoBackup, getAutoBackupStatus, getServerStatus);
}

/** Mounted once in the admin shell: runs the background watcher on every admin page, and shows a one-tap banner when the browser needs to be re-allowed to write to the backup folder. */
export function AutoBackupWatcher() {
  const s = useAutoBackupStatus();
  useEffect(() => startAutoBackup(), []);
  if (!s.enabled || !s.needsPermission || !s.supported) return null;
  return (
    <button type="button" onClick={() => void resumeAutoBackup()} className="bg-warning-soft text-warning fixed inset-x-3 top-[calc(4.5rem+env(safe-area-inset-top))] z-40 flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-medium shadow-md lg:left-auto lg:right-4 lg:top-20 lg:max-w-sm">
      <DatabaseBackup aria-hidden className="size-4 shrink-0" />
      Auto-backup is paused. Tap to let it keep saving to your folder.
    </button>
  );
}
