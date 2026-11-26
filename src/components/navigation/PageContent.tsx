"use client";

import type { ReactNode } from "react";
import { PageTransition } from "@/components/ui/PageTransition";
import { cn } from "@/lib/utils";
import { useMobileChrome } from "@/components/mobile/MobileChrome";
import { useHeaderVariant } from "./HeaderVariantContext";

/**
 * Reserves space under the fixed header for normal ("solid") pages. Pages
 * that opt into `usePageHeaderVariant("overlay")` for a full-bleed hero get
 * no top padding — their hero is meant to sit behind the transparent header.
 * Also the one place the route-change entrance transition is applied, so
 * individual pages never need to wire that up themselves.
 */
export function PageContent({ children }: { children: ReactNode }) {
  const variant = useHeaderVariant();
  const { barOverlay } = useMobileChrome();

  return (
    // Below `lg` the phone top bar is a solid bar, not a transparent header over
    // a hero, so every page clears it whichever header variant it asks for.
    <main
      className={cn(
        "flex-1 lg:pt-0",
        !barOverlay && "pt-[calc(var(--m-topbar-h)+env(safe-area-inset-top))]",
        // The variant is only known after hydration, so the server HTML always starts
        // as "solid" — that briefly pushed full-bleed heroes down 64px, then snapped
        // back. A hero marked `data-overlay-hero` cancels the padding in pure CSS, so
        // it is right from the very first paint.
        variant === "solid" && "lg:pt-16 lg:has-[[data-overlay-hero]]:pt-0!",
      )}
    >
      <PageTransition>{children}</PageTransition>
    </main>
  );
}
