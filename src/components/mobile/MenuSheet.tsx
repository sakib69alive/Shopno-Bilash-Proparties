"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronRight, Heart, House, Lock, MessageCircle, Phone, Search, X } from "lucide-react";
import { Logo } from "@/components/navigation/Logo";
import { PUBLIC_PRIMARY_CTA } from "@/config/navigation";
import { useSearch } from "@/components/search/SearchContext";
import { telHref, whatsappHref } from "@/lib/contactLinks";
import { cn } from "@/lib/utils";
import { BottomSheet } from "./BottomSheet";
import { useMobileChrome } from "./MobileChrome";

// Every public page the Explore cards and the Home/Saved row don't cover, so the menu stays a complete map of the site.
const COMPANY_LINKS: { label: string; href: string }[] = [
  { label: "About", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Founder", href: "/founder" },
  { label: "Landowners & Partners", href: "/landowners" },
  { label: "Gallery", href: "/gallery" },
  { label: "News", href: "/news" },
];

/** Thin architectural line art for the "Projects" card. */
function ProjectsArt() {
  return (
    <svg aria-hidden viewBox="0 0 170 96" preserveAspectRatio="xMaxYMax meet" fill="none" strokeLinecap="round" className="block size-full text-[#d4bd86]/75">
      {/* upper volume: cantilevered slab with vertical fins */}
      <g stroke="currentColor" strokeWidth="1.1" opacity="0.95">
        <path d="M30 22 H170 M30 22 V50 M30 50 H170" />
        <path d="M30 56 H170" strokeWidth="2" />
      </g>
      <g stroke="currentColor" strokeWidth="0.8" opacity="0.55">
        <path d="M42 22 V50 M54 22 V50 M66 22 V50 M78 22 V50 M90 22 V50 M102 22 V50 M114 22 V50 M126 22 V50 M138 22 V50 M150 22 V50 M162 22 V50" />
      </g>
      {/* ground volume: glazing and entrance */}
      <g stroke="currentColor" strokeWidth="1.1" opacity="0.95">
        <path d="M14 62 V96 M14 62 H108 M108 62 V96" />
        <path d="M0 95.5 H170" strokeWidth="0.8" opacity="0.6" />
      </g>
      <g stroke="currentColor" strokeWidth="0.8" opacity="0.55">
        <path d="M38 62 V96 M62 62 V96 M86 62 V96 M14 78 H108" />
      </g>
      <path d="M118 96 V74 H138 V96" stroke="currentColor" strokeWidth="1" opacity="0.7" />
    </svg>
  );
}

/** Floor-plan line art for the "Properties" card. */
function PropertiesArt() {
  return (
    <svg aria-hidden viewBox="0 0 170 96" preserveAspectRatio="xMaxYMax meet" fill="none" strokeLinecap="round" strokeLinejoin="round" className="text-accent/65 block size-full">
      {/* walls */}
      <g stroke="currentColor" strokeWidth="1.4">
        <path d="M18 96 V14 H170" />
        <path d="M18 56 H62" />
        <path d="M84 14 V54 M84 54 H112" />
        <path d="M112 54 V96" />
      </g>
      {/* door swings */}
      <g stroke="currentColor" strokeWidth="0.9" opacity="0.7">
        <path d="M62 56 V36 M62 36 A20 20 0 0 1 82 56" strokeDasharray="2.5 2.5" />
        <path d="M112 74 H92 M92 74 A20 20 0 0 1 112 94" strokeDasharray="2.5 2.5" />
      </g>
      {/* furniture */}
      <g stroke="currentColor" strokeWidth="0.9" opacity="0.5">
        <rect x="26" y="22" width="28" height="22" rx="3" />
        <path d="M26 30 H54" />
        <rect x="124" y="24" width="36" height="14" rx="4" />
        <circle cx="142" cy="72" r="9" />
      </g>
    </svg>
  );
}

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

/** Whether a menu link points at the page the visitor is on. */
function isCurrent(href: string, pathname: string, hash: string): boolean {
  const [path, anchor] = href.split("#");
  if (pathname !== path && !pathname.startsWith(`${path}/`)) return false;
  if (path === "/landowners") return anchor ? hash === `#${anchor}` : hash !== "#investment";
  return true;
}

const SECTION_LABEL = "text-accent text-[0.8125rem] font-semibold tracking-[0.28em] uppercase";
const EXPLORE_CARD = "flex h-36 min-w-0 flex-col overflow-hidden rounded-[1.375rem] border transition-transform focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] min-[400px]:h-[10rem]";
const EXPLORE_CARD_HEADER = "flex shrink-0 items-center justify-between gap-1.5 px-3.5 pt-4 pb-2 min-[400px]:px-5";
const EXPLORE_CARD_TITLE = "font-serif-display text-[clamp(1.125rem,5.8vw,1.75rem)] leading-none";
const EXPLORE_CARD_ART = "pointer-events-none min-h-0 flex-1 pl-3";

/**
 * The "Menu" tab's bottom sheet: logo + serif "Menu" header, search, two big
 * Explore cards (Projects / Properties), a Home | Saved row, the Company
 * pages as plain rows, a large Enquire button, quick WhatsApp / Call, and the
 * sign-in entry for owners and staff.
 */
export function MenuSheet() {
  const { menuOpen, closeMenu, contact } = useMobileChrome();
  const { openSearch } = useSearch();
  const pathname = usePathname();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");

  // Close after navigating (a same-page hash link wouldn't change the pathname, so links also close it on tap).
  useEffect(() => {
    closeMenu();
  }, [pathname, closeMenu]);

  function handleSearch() {
    closeMenu();
    openSearch();
  }

  const home = pathname === "/";
  const saved = pathname === "/saved";

  return (
    <BottomSheet
      open={menuOpen}
      onClose={closeMenu}
      title="Menu"
      className="lg:hidden"
      panelClassName="mx-auto max-w-xl border-t border-border shadow-[0_-16px_54px_-16px_rgba(25,45,37,0.32)]"
      header={(titleId) => (
        <div className="flex min-h-[4.5rem] items-center gap-3.5 pt-2">
          <Logo className="h-10 sm:h-10" />
          <span aria-hidden className="bg-border-strong h-9 w-px shrink-0" />
          <h2 id={titleId} className="font-serif-display text-fg min-w-0 flex-1 text-[2.5rem] leading-none">
            Menu
          </h2>
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close"
            className="border-border-strong text-fg active:bg-surface flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      )}
    >
      <button
        type="button"
        onClick={handleSearch}
        className="border-border-strong text-fg-muted active:bg-surface mt-3 flex h-12 w-full items-center gap-3 rounded-full border px-5 text-left text-[0.9375rem] transition-colors"
      >
        <Search aria-hidden className="text-fg size-[18px] shrink-0" />
        Search projects and properties
      </button>

      <nav aria-label="Pages">
        <div className="mt-8 flex items-center gap-4">
          <h3 className={SECTION_LABEL}>Explore</h3>
          <span aria-hidden className="bg-accent/60 h-px flex-1" />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link
            href="/projects"
            onClick={closeMenu}
            aria-current={pathname.startsWith("/projects") ? "page" : undefined}
            className={cn(EXPLORE_CARD, "bg-accent text-accent-foreground border-transparent")}
          >
            <span className={EXPLORE_CARD_HEADER}>
              <span className={EXPLORE_CARD_TITLE}>Projects</span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 opacity-85" />
            </span>
            <span className={EXPLORE_CARD_ART}><ProjectsArt /></span>
          </Link>
          <Link
            href="/properties"
            onClick={closeMenu}
            aria-current={pathname.startsWith("/properties") ? "page" : undefined}
            className={cn(EXPLORE_CARD, "bg-surface text-fg border-border")}
          >
            <span className={EXPLORE_CARD_HEADER}>
              <span className={EXPLORE_CARD_TITLE}>Properties</span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 opacity-85" />
            </span>
            <span className={EXPLORE_CARD_ART}><PropertiesArt /></span>
          </Link>
        </div>

        <div className="border-border-strong mt-3 grid grid-cols-2 overflow-hidden rounded-[1.75rem] border">
          <Link
            href="/"
            onClick={closeMenu}
            aria-current={home ? "page" : undefined}
            className="text-fg active:bg-surface flex h-14 items-center gap-3 px-5 text-[1.0625rem] font-medium transition-colors"
          >
            <House aria-hidden className="text-accent size-6 shrink-0" />
            <span className="flex-1">Home</span>
            {home && <span aria-hidden className="bg-fg size-2 rounded-full" />}
          </Link>
          <Link
            href="/saved"
            onClick={closeMenu}
            aria-current={saved ? "page" : undefined}
            className="border-border-strong text-fg active:bg-surface flex h-14 items-center gap-3.5 border-l px-5 text-[1.0625rem] font-medium transition-colors"
          >
            <Heart aria-hidden className="text-accent size-6 shrink-0" />
            <span className="flex-1">Saved</span>
            {saved && <span aria-hidden className="bg-fg size-2 rounded-full" />}
          </Link>
        </div>

        <div className="mt-8 flex items-center gap-4">
          <h3 className={SECTION_LABEL}>Company</h3>
          <span aria-hidden className="bg-accent/60 h-px flex-1" />
        </div>
        <ul className="border-border-strong bg-surface-raised/50 mt-4 overflow-hidden rounded-[1.75rem] border">
          {COMPANY_LINKS.map(({ label, href }) => {
            const current = isCurrent(href, pathname, hash);
            return (
              <li key={href} className="border-border border-b last:border-b-0">
                <Link
                  href={href}
                  onClick={closeMenu}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "focus-visible:outline-accent active:bg-surface flex h-[3.5rem] items-center justify-between pr-3.5 pl-5 text-[1.125rem] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2",
                    current ? "text-accent" : "text-fg",
                  )}
                >
                  {label}
                  <span aria-hidden className="bg-surface flex size-8 shrink-0 items-center justify-center rounded-full"><ChevronRight className="text-fg-muted size-[18px]" /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Link
        href={PUBLIC_PRIMARY_CTA.href}
        onClick={closeMenu}
        className="bg-accent text-accent-foreground font-serif-display mt-7 flex h-[4.25rem] items-center justify-between rounded-full pr-2.5 pl-7 text-[1.875rem] transition-transform active:scale-[0.98]"
      >
        Enquire
        <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-white/15"><ChevronRight className="size-6" /></span>
      </Link>

      {(contact.whatsapp || contact.phone) && (
        <div className={`mt-3 grid gap-3 ${contact.whatsapp && contact.phone ? "grid-cols-2" : "grid-cols-1"}`}>
          {contact.whatsapp && (
            <a
              href={whatsappHref(contact.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="border-border-strong text-fg active:bg-surface flex h-12 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-colors"
            >
              <MessageCircle aria-hidden className="text-accent size-[18px]" />
              WhatsApp
            </a>
          )}
          {contact.phone && (
            <a
              href={telHref(contact.phone)}
              className="border-border-strong text-fg active:bg-surface flex h-12 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-colors"
            >
              <Phone aria-hidden className="text-accent size-[18px]" />
              Call
            </a>
          )}
        </div>
      )}

      <Link href="/login" onClick={closeMenu} className="text-fg-muted mt-4 flex h-11 items-center justify-center gap-2 text-sm font-medium">
        <Lock aria-hidden className="size-4" />
        Sign in to your account
      </Link>
    </BottomSheet>
  );
}
