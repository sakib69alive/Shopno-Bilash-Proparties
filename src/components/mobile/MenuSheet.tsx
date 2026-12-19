"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Heart, Lock, MessageCircle, Phone, Search, X } from "lucide-react";
import { Logo } from "@/components/navigation/Logo";
import { PUBLIC_PRIMARY_CTA } from "@/config/navigation";
import { useSearch } from "@/components/search/SearchContext";
import { useSavedIds } from "@/hooks/useSavedProperties";
import { telHref, whatsappHref } from "@/lib/contactLinks";
import { cn } from "@/lib/utils";
import { useMobileChrome } from "./MobileChrome";

// The whole public site, in the order a visitor explores it. This menu is the only site navigation on phones
// (there is no bottom tab bar), so it must stay a complete map.
const PRIMARY_LINKS: { label: string; href: string }[] = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Properties", href: "/properties" },
  { label: "Landowners & JV", href: "/landowners" },
  { label: "Services", href: "/services" },
  { label: "About", href: "/about" },
];

const SECONDARY_LINKS: { label: string; href: string }[] = [
  { label: "Founder", href: "/founder" },
  { label: "Gallery", href: "/gallery" },
  { label: "News", href: "/news" },
];

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

/** Whether a menu link points at the page the visitor is on. */
function isCurrent(href: string, pathname: string, hash: string): boolean {
  if (href === "/") return pathname === "/";
  const [path, anchor] = href.split("#");
  if (pathname !== path && !pathname.startsWith(`${path}/`)) return false;
  if (path === "/landowners") return anchor ? hash === `#${anchor}` : hash !== "#investment";
  return true;
}

/**
 * Phone site menu — a full-screen dark overlay opened from the top bar's "Menu" button. Big numbered page names
 * (the premium-developer pattern), a quiet secondary row, then Enquire / WhatsApp / Call and sign-in. Links rise
 * in one after another when it opens.
 */
export function MenuSheet() {
  const { menuOpen: open, closeMenu, contact } = useMobileChrome();
  const { openSearch } = useSearch();
  const pathname = usePathname();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const savedCount = useSavedIds().length;
  const panelRef = useRef<HTMLDivElement>(null);

  // Close after navigating (a same-page hash link wouldn't change the pathname, so links also close it on tap).
  useEffect(() => {
    closeMenu();
  }, [pathname, closeMenu]);

  // Freeze the page behind, trap focus, Escape closes — same rules the old bottom sheet followed.
  useEffect(() => {
    if (!open) return;
    const restore = document.activeElement as HTMLElement | null;
    const scrollY = window.scrollY;
    const body = document.body;
    const previous = { overflow: body.style.overflow, position: body.style.position, top: body.style.top, width: body.style.width };
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") return closeMenu();
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      body.style.overflow = previous.overflow;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      window.scrollTo(0, scrollY);
      document.removeEventListener("keydown", onKeyDown);
      restore?.focus?.();
    };
  }, [open, closeMenu]);

  function handleSearch() {
    closeMenu();
    openSearch();
  }

  // Each block rises 14px and fades in, one after another, only while opening.
  const rise = cn(
    "transition-[opacity,transform] duration-500 ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none",
    open ? "translate-y-0 opacity-100" : "translate-y-3.5 opacity-0",
  );
  const delay = (i: number) => ({ transitionDelay: open ? `${80 + i * 45}ms` : "0ms" });

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      aria-hidden={!open}
      inert={!open || undefined}
      className={cn(
        "bg-bg text-fg fixed inset-0 z-[70] flex flex-col transition-[opacity,visibility] duration-300 ease-[var(--ease-standard)] lg:hidden",
        open ? "visible opacity-100" : "pointer-events-none invisible opacity-0",
      )}
    >
      {/* Same height and gutters as the top bar, so the logo and the Menu/Close button don't jump. */}
      <div className="flex h-[calc(var(--m-topbar-h)+env(safe-area-inset-top))] shrink-0 items-center justify-between px-[var(--gutter)] pt-[env(safe-area-inset-top)]">
        <Logo tone="inverted" className="h-10 sm:h-10" />
        <button
          type="button"
          onClick={closeMenu}
          className="border-border-strong text-fg active:bg-surface flex h-10 items-center gap-2 rounded-full border pr-3 pl-4 text-[0.8125rem] font-semibold tracking-[0.08em] uppercase transition-colors"
        >
          Close
          <X aria-hidden className="size-4" />
        </button>
      </div>

      <div className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-[var(--gutter)] pt-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <button
          type="button"
          onClick={handleSearch}
          className={cn(
            "border-border text-fg-muted active:bg-surface flex h-11 w-full items-center gap-3 border-b text-left text-[0.9375rem]",
            rise,
          )}
          style={delay(0)}
        >
          <Search aria-hidden className="text-fg-subtle size-[18px] shrink-0" />
          Search projects and properties
        </button>

        <nav aria-label="Pages" className="mt-6">
          <ul>
            {PRIMARY_LINKS.map(({ label, href }, i) => {
              const current = isCurrent(href, pathname, hash);
              return (
                <li key={href} className={cn("border-border border-b", rise)} style={delay(i + 1)}>
                  <Link
                    href={href}
                    onClick={closeMenu}
                    aria-current={current ? "page" : undefined}
                    className="group flex min-h-[4.25rem] items-center gap-4 py-2"
                  >
                    <span className="text-fg-subtle w-6 shrink-0 text-xs font-semibold tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <span
                      className={cn(
                        "font-display min-w-0 flex-1 text-[2rem] leading-[1.05] font-bold tracking-[-0.035em] transition-colors",
                        current ? "text-fg" : "text-fg/75 group-active:text-fg",
                      )}
                    >
                      {label}
                    </span>
                    {current ? (
                      <span aria-hidden className="bg-premium size-2 shrink-0 rounded-full" />
                    ) : (
                      <ArrowUpRight aria-hidden className="text-fg-subtle size-5 shrink-0" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          <ul className={cn("mt-6 flex flex-wrap gap-x-6 gap-y-1", rise)} style={delay(PRIMARY_LINKS.length + 1)}>
            {SECONDARY_LINKS.map(({ label, href }) => {
              const current = isCurrent(href, pathname, hash);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={closeMenu}
                    aria-current={current ? "page" : undefined}
                    className={cn("flex min-h-11 items-center text-[0.9375rem] font-medium", current ? "text-premium" : "text-fg-muted")}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                href="/saved"
                onClick={closeMenu}
                aria-current={pathname === "/saved" ? "page" : undefined}
                className={cn("flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium", pathname === "/saved" ? "text-premium" : "text-fg-muted")}
              >
                <Heart aria-hidden className="size-4" />
                Saved{savedCount > 0 && <span className="text-fg tabular-nums">({savedCount})</span>}
              </Link>
            </li>
          </ul>
        </nav>

        <div className={cn("mt-8", rise)} style={delay(PRIMARY_LINKS.length + 2)}>
          <p className="eyebrow-wide text-fg-subtle flex items-center gap-3">
            <span aria-hidden className="h-px w-8 bg-[var(--color-stone,#77716b)]" />
            Talk to us
          </p>
          <Link
            href={PUBLIC_PRIMARY_CTA.href}
            onClick={closeMenu}
            className="bg-accent text-accent-foreground mt-4 flex h-14 items-center justify-between rounded-full pr-2 pl-6 text-base font-semibold transition-transform active:scale-[0.98]"
          >
            Enquire
            <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-black/10">
              <ArrowUpRight className="size-5" />
            </span>
          </Link>

          {(contact.whatsapp || contact.phone) && (
            <div className={cn("mt-3 grid gap-3", contact.whatsapp && contact.phone ? "grid-cols-2" : "grid-cols-1")}>
              {contact.whatsapp && (
                <a
                  href={whatsappHref(contact.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-border-strong text-fg active:bg-surface flex h-12 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-colors"
                >
                  <MessageCircle aria-hidden className="size-[18px]" />
                  WhatsApp
                </a>
              )}
              {contact.phone && (
                <a
                  href={telHref(contact.phone)}
                  className="border-border-strong text-fg active:bg-surface flex h-12 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition-colors"
                >
                  <Phone aria-hidden className="size-[18px]" />
                  Call
                </a>
              )}
            </div>
          )}

          <Link href="/login" onClick={closeMenu} className="text-fg-subtle mt-4 flex h-11 items-center justify-center gap-2 text-sm font-medium">
            <Lock aria-hidden className="size-4" />
            Sign in to your account
          </Link>
        </div>
      </div>
    </div>
  );
}
