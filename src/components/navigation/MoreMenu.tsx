"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { PUBLIC_NAV_MORE } from "@/config/navigation";
import { cn } from "@/lib/utils";

/** "More" dropdown for the desktop header — the pages that aren't top-level nav items. */
export function MoreMenu({ tone = "default" }: { tone?: "default" | "inverted" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const inActiveSection = PUBLIC_NAV_MORE.some((i) => pathname === i.href.split("#")[0]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "text-nav inline-flex cursor-pointer items-center gap-1 py-1 transition-colors duration-150",
          tone === "inverted" ? "text-white/80 hover:text-white" : "text-fg-muted hover:text-fg",
          (open || inActiveSection) && (tone === "inverted" ? "text-white" : "text-fg"),
        )}
      >
        More
        <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          id={menuId}
          className="absolute top-full right-0 z-50 mt-3 min-w-52 rounded-2xl border border-white/20 bg-[#111110]/80 p-1.5 text-[#f5efe4] shadow-[0_20px_50px_-12px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.12)] backdrop-blur-2xl backdrop-saturate-[1.4]"
        >
          {PUBLIC_NAV_MORE.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="text-body-sm block rounded-xl px-3.5 py-2.5 text-[#f5efe4] transition-colors hover:bg-white/10 hover:shadow-[inset_0_1px_0_rgba(255,255,255,.12)]"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
