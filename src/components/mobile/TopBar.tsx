"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/navigation/Logo";
import { useMobileChrome } from "./MobileChrome";
import { cn } from "@/lib/utils";
import { getMobileTitle, type RouteTitleData } from "@/lib/routeTitles";
import type { CompanySettings } from "@/types/settings";

// Over a hero the bar stays transparent for as long as the photo is behind it, then turns solid across this many px
// as the photo's bottom edge slides up past the bar.
const FADE_DISTANCE = 48;

const BAR =
  "fixed inset-x-0 top-0 z-40 flex items-center px-[var(--gutter)] pt-[env(safe-area-inset-top)] h-[calc(var(--m-topbar-h)+env(safe-area-inset-top))] lg:hidden";

// Solid, not glass: blurred translucency turns murky grey over dark sections. Instead the bar is plain page colour
// and, once content scrolls under it, a long soft shadow fades in below it — no line, no hard edge.
function BarGlass({ progress, clear }: { progress: number; clear: boolean }) {
  const opacity = clear ? progress : 1;
  return (
    <span
      aria-hidden
      style={{ opacity }}
      className={cn(
        "pointer-events-none absolute inset-0",
        "bg-bg",
        progress >= 1 ? "shadow-[0_10px_24px_-10px_rgb(var(--shadow-color)/0.16)]" : "shadow-none",
      )}
    />
  );
}

const ROUND_BUTTON =
  "bg-surface-raised text-fg flex size-10 items-center justify-center rounded-full transition-[transform,background-color] duration-150 active:scale-90 active:bg-border";

// Over a hero photo the round buttons turn into white-tinted glass instead of the stone chip.
const OVER_BUTTON = (over: boolean) => (over ? "bg-white/20 text-white active:bg-white/30" : "");

/** Where "back" goes when there is no in-app history to return to (a page opened from a shared link). */
function parentPath(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  // /projects/x/units/y → /projects/x ("/projects/x/units" is not a page).
  segments.pop();
  if (segments[segments.length - 1] === "units") segments.pop();
  return segments.length ? `/${segments.join("/")}` : "/";
}

/**
 * Phone top bar — fixed, solid with a soft shadow once scrolled. The
 * home page gets the brand row (menu, logo and enquiry link); every other page gets
 * back, the logo and the page title. Replaces the desktop `Header`
 * below `lg`.
 */
export function TopBar({ settings, routeTitleData }: { settings: CompanySettings | null; routeTitleData: RouteTitleData }) {
  const pathname = usePathname();
  const router = useRouter();
  const { barOverlay, openMenu } = useMobileChrome();
  // Counts route changes since the shell mounted: a first visit to a page
  // has nothing in-app to go "back" to, so it goes to the parent instead of
  // leaving the site.
  const visits = useRef(0);
  const headerRef = useRef<HTMLElement>(null);
  // 0 at the top of the page → 1 once scrolled FADE_DISTANCE px (quantised so scrolling does not re-render on every pixel).
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    function onScroll() {
      const hero = barOverlay ? document.querySelector("[data-bar-hero]") : null;
      let raw: number;
      if (pathname === "/") {
        raw = window.scrollY / 96;
      } else if (hero) {
        // Solid only once the hero photo has scrolled out from behind the bar.
        const barBottom = headerRef.current?.getBoundingClientRect().bottom ?? 68;
        raw = (barBottom + FADE_DISTANCE - hero.getBoundingClientRect().bottom) / FADE_DISTANCE;
      } else {
        raw = window.scrollY > 4 ? 1 : 0;
      }
      const next = Math.round(Math.min(1, Math.max(0, raw)) * 20) / 20;
      setProgress((c) => (c === next ? c : next));
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [barOverlay, pathname]);

  useEffect(() => {
    visits.current += 1;
  }, [pathname]);


  const lightControls = barOverlay && progress < 0.5;
  const home = pathname === "/";
  const title = home ? (settings?.displayName || "Shopno Bilash Properties") : getMobileTitle(pathname, routeTitleData);

  function goBack() {
    if (visits.current > 1) router.back();
    else router.push(parentPath(pathname));
  }

  if (home) {
    return (
      <header ref={headerRef} className={cn(BAR, "justify-between text-[#faf4ea]")}
        style={{
          backgroundColor: `rgb(10 10 9 / ${progress})`,
          // At the top the bar sits 1rem lower; it eases up into place as the page scrolls.
          paddingTop: `calc(env(safe-area-inset-top) + ${(1 - progress).toFixed(3)}rem)`,
          height: `calc(var(--m-topbar-h) + env(safe-area-inset-top) + ${(1 - progress).toFixed(3)}rem)`,
        }}>
        <button type="button" onClick={openMenu} aria-label="Open menu" aria-haspopup="dialog"
          className="flex size-11 flex-col justify-center gap-1.5 pl-1">
          <span className="h-px w-6 bg-current" />
          <span className="h-px w-6 bg-current" />
        </button>
        <Logo src={settings?.logo} mode={settings?.logoMode} displayName={settings?.displayName}
          tone="inverted" className="absolute left-1/2 h-[clamp(2.875rem,12.75vw,3.5rem)] -translate-x-1/2 sm:h-14" />
        <Link href="/contact" className="flex min-h-11 items-center gap-1 text-sm">
          Enquire <ArrowUpRight size={15} aria-hidden />
        </Link>
      </header>
    );
  }

  return (
    <header ref={headerRef} className={BAR}>
      <BarGlass progress={progress} clear={barOverlay} />
      <div className={cn("relative flex w-full items-center gap-3", pathname === "/properties" && "max-[370px]:gap-1.5 max-[370px]:[&>p]:text-base")}>
        <button type="button" onClick={goBack} aria-label="Go back" className={cn(ROUND_BUTTON, OVER_BUTTON(lightControls), "shrink-0")}>
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <Logo
          src={settings?.logo}
          mode={settings?.logoMode}
          displayName={settings?.displayName}
          variant="icon"
          tone="inverted"
          className="h-8 drop-shadow-[0_1px_3px_rgba(0,0,0,0.35)] sm:h-8"
        />
        <span aria-hidden className="h-7 w-px shrink-0 bg-white/20" />
        <p className="font-display text-fg line-clamp-2 min-w-0 flex-1 text-[1.125rem] leading-tight font-bold tracking-[-0.02em]">
          {title}
        </p>

        {/* The site's only navigation on phones: a quiet text button that opens the full-screen menu. */}
        <button
          type="button"
          onClick={openMenu}
          aria-label="Open menu"
          aria-haspopup="dialog"
          className={cn(
            "flex h-10 shrink-0 items-center gap-2.5 rounded-full border pr-3.5 pl-4 text-[0.8125rem] font-semibold tracking-[0.08em] uppercase transition-colors duration-150",
            lightControls ? "border-white/30 bg-black/20 text-white active:bg-black/40" : "border-border-strong text-fg active:bg-surface",
          )}
        >
          Menu
          <span aria-hidden className="flex w-4 flex-col gap-[5px]">
            <span className="h-px w-full bg-current" />
            <span className="h-px w-2/3 self-end bg-current" />
          </span>
        </button>
      </div>
    </header>
  );
}
