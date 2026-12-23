"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUiLanguage } from "@/components/ui/UiLanguage";
import type { Label } from "@/features/accounting/chart";

/** A Bangla/English pair that follows the admin language button. Returns a plain string, so it also works inside <option>. */
export function T({ en, bn }: Label) {
  return useUiLanguage().locale === "bn" ? bn : en;
}

/** Paper is always white, so a dark admin theme is switched off for the length of the print dialog. */
function printLight() {
  const root = document.documentElement;
  const theme = root.getAttribute("data-theme");
  root.setAttribute("data-theme", "light");
  window.print();
  if (theme) root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
}

export function PrintButton() {
  return (
    <button type="button" onClick={printLight} className="border-border-strong text-fg h-10 rounded-full border px-4 text-sm font-semibold print:hidden">
      <T en="Print / PDF" bn="প্রিন্ট / PDF" />
    </button>
  );
}

/** Opens the print dialog (where "Save as PDF" downloads the file) for a one-click PDF link, then drops the flag from the address. */
export function AutoPrint({ cleanHref }: { cleanHref: string }) {
  const router = useRouter();
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      await document.fonts.ready;
      if (cancelled) return;
      printLight();
      router.replace(cleanHref, { scroll: false });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanHref, router]);
  return null;
}
