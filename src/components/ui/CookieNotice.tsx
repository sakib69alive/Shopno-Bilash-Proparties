"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { dismissCookieNotice, getServerSnapshot, getSnapshot, subscribe } from "@/lib/cookieNotice";

/**
 * Closing this notice only remembers the dismissal.
 *
 * It waits for the visitor's first scroll, tap or key press before
 * appearing. Shown straight away, it was the last big block of text to
 * paint (after JavaScript loaded), so browsers measured *it* as the page's
 * main content — making every page look ~1 s slower to Google and in
 * Admin → Website speed — and it covered the hero on first sight.
 */
export function CookieNotice() {
  const dismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [engaged, setEngaged] = useState(false);

  useEffect(() => {
    if (dismissed) return;
    const show = () => setEngaged(true);
    const events = ["scroll", "pointerdown", "keydown"] as const;
    for (const e of events) window.addEventListener(e, show, { once: true, passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, show);
    };
  }, [dismissed]);

  if (dismissed || !engaged) return null;

  return (
    <div className="fixed inset-x-0 bottom-[env(safe-area-inset-bottom)] z-[42] px-4 pb-3 sm:px-6 lg:bottom-0 lg:z-30 lg:pb-6">
      <div className="bg-fg text-bg max-lg:bg-surface-raised max-lg:border-border mx-auto flex max-w-xl items-center gap-4 rounded-lg px-5 py-4 shadow-sm max-lg:rounded-2xl max-lg:border max-lg:py-3 max-lg:shadow-[0_12px_32px_rgb(0_0_0/0.5)]">
        <p className="text-body-sm flex-1 text-white/80">
          We use cookies for sign-in and browser storage for recent searches, saved properties, preferences and anonymous visit counts.{" "}
          <Link href="/cookies" className="text-white underline underline-offset-4 hover:text-white/70">
            Learn more
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={dismissCookieNotice}
          aria-label="Dismiss this notice"
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
