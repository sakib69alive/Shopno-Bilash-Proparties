"use client";

import { useTransition } from "react";
import { formatDateTime } from "@/lib/format";
import { markNotificationRead } from "@/features/notifications/actions";
import { Media } from "@/components/ui/Media";
import { cn } from "@/lib/utils";
import type { Notification } from "@/types/notification";

export function OwnerNotificationRow({ notification }: { notification: Notification }) {
  const [isPending, startTransition] = useTransition();
  const unread = (notification.status ?? (notification.readAt ? "read" : "unread")) === "unread";
  const message = notification.event === "payment.due"
    ? notification.body.replace(/ \(\d+ days? from now\)(?=\.?$)/, "")
    : notification.body;

  function handleClick() {
    if (!unread) return;
    startTransition(() => {
      // A staff member viewing the app as this client is read-only: the request is refused, which is fine and must not surface as an error.
      Promise.resolve(markNotificationRead(notification.id)).catch(() => {});
    });
  }

  return (
    <li
      className={cn(
        "flex items-start gap-3 p-5 transition-colors",
        unread ? "bg-accent-soft/40" : "",
        isPending && "opacity-60",
      )}
    >
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-accent" : "bg-transparent")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-body text-fg font-medium">{notification.title}</p>
        <p className="text-body-sm text-fg-muted mt-0.5">{message}</p>
        {notification.imageUrl && (
          <div className="mt-2.5 max-w-xs">
            <Media src={notification.imageUrl} alt="" ratio="standard" radius="md" sizes="320px" />
          </div>
        )}
        <p className="text-caption text-fg-subtle mt-1.5">{formatDateTime(new Date(notification.createdAt))}</p>
        {unread && (
          <button type="button" onClick={handleClick} disabled={isPending} className="text-accent mt-1 min-h-11 text-sm font-medium hover:underline">
            {isPending ? "Marking as read…" : "Mark as read"}
          </button>
        )}
      </div>
    </li>
  );
}
