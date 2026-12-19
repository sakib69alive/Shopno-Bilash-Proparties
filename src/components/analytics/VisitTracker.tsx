"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Sends one tiny, anonymous beacon per public page view to `/api/track`
 * (Admin → Visitors). The visitor gets a random id in localStorage — no
 * name, no IP address. How the visit arrived (QR code, Google, Facebook,
 * typed address…) is worked out once, on the first page of the visit, and
 * then carried along so every page of that visit counts under the same source.
 */
const VISITOR_KEY = "sbp-visitor";
const SESSION_KEY = "sbp-visit";
const SESSION_IDLE_MS = 30 * 60 * 1000;

interface VisitSession {
  id: string;
  last: number;
  ref: string;
  qr: string;
  us: string;
  um: string;
  uc: string;
  ad: string;
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
      );
}

function referrerHost(): string {
  try {
    if (!document.referrer) return "";
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    return host === location.hostname.replace(/^www\./, "") ? "" : host;
  } catch {
    return "";
  }
}

export function VisitTracker() {
  const pathname = usePathname();
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || lastSent.current === pathname) return;
    lastSent.current = pathname;

    try {
      let visitorId = localStorage.getItem(VISITOR_KEY) ?? "";
      if (!visitorId) {
        visitorId = newId();
        localStorage.setItem(VISITOR_KEY, visitorId);
      }

      const params = new URLSearchParams(location.search);
      const now = Date.now();
      let session: VisitSession | null = null;
      try {
        session = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null") as VisitSession | null;
      } catch {
        session = null;
      }
      const qr = params.get("qr") ?? "";
      const fresh = !session || now - session.last > SESSION_IDLE_MS || Boolean(qr);
      if (fresh) {
        session = {
          id: newId(),
          last: now,
          ref: referrerHost(),
          qr,
          us: params.get("utm_source") ?? "",
          um: params.get("utm_medium") ?? "",
          uc: params.get("utm_campaign") ?? "",
          ad: params.has("gclid") ? "g" : params.has("fbclid") ? "f" : "",
        };
      }
      const current = session as VisitSession;
      current.last = now;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(current));

      if (qr) {
        // Tidy the address bar: the QR label has done its job.
        params.delete("qr");
        const rest = params.toString();
        history.replaceState(history.state, "", location.pathname + (rest ? `?${rest}` : "") + location.hash);
      }

      const payload = JSON.stringify({
        v: visitorId,
        s: current.id,
        p: pathname,
        l: fresh,
        ref: current.ref,
        qr: current.qr,
        us: current.us,
        um: current.um,
        uc: current.uc,
        ad: current.ad,
      });
      const blob = new Blob([payload], { type: "application/json" });
      if (!navigator.sendBeacon?.("/api/track", blob)) {
        void fetch("/api/track", { method: "POST", body: payload, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
      }
    } catch {
      // Private mode / storage blocked: simply don't count this view.
    }
  }, [pathname]);

  return null;
}
