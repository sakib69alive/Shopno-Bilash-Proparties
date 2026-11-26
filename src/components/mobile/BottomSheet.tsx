"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** Visible heading; also the dialog's accessible name. */
  title: string;
  children: ReactNode;
  /** Extra classes on the outer layer (e.g. `lg:hidden` for a phone-only sheet). */
  className?: string;
  /** Extra classes on the sliding panel. */
  panelClassName?: string;
  /** Paints the sheet with the site's blueprint dot-grid on the stone surface colour (the same texture as About's story section). */
  textured?: boolean;
  /** Replaces the default title + close row; receives the id the dialog's `aria-labelledby` points at. */
  header?: (titleId: string) => ReactNode;
}

const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])";
// Pull the sheet down this far (px) and let go to dismiss it.
const DISMISS_DISTANCE = 90;

/**
 * Phone-style sheet that slides up from the bottom edge: scrim, grab handle,
 * swipe-down-to-dismiss on the header, Escape / scrim tap to close, focus
 * kept inside while open. The `fixed` layer never animates its own
 * transform (Header.tsx documents the compositor bug that causes) — only
 * the inner, absolutely-positioned panel slides.
 */
export function BottomSheet({ open, onClose, title, children, className, panelClassName, textured = false, header }: BottomSheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const dragStartY = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) return;

    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    // Freeze the page behind the sheet. `overflow: hidden` alone is ignored by
    // iOS Safari and some Android browsers (the page scrolls under the sheet),
    // so the body is pinned with position: fixed and the scroll spot restored on close.
    const scrollY = window.scrollY;
    const body = document.body;
    const previous = { overflow: body.style.overflow, position: body.style.position, top: body.style.top, width: body.style.width };
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";

    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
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
      restoreFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  function onTouchStart(e: React.TouchEvent) {
    dragStartY.current = e.touches[0].clientY;
  }
  function onTouchMove(e: React.TouchEvent) {
    if (dragStartY.current === null) return;
    setDragY(Math.max(0, e.touches[0].clientY - dragStartY.current));
  }
  function onTouchEnd() {
    if (dragY > DISMISS_DISTANCE) onClose();
    dragStartY.current = null;
    setDragY(0);
  }

  const dragging = dragY > 0;

  return (
    <div
      aria-hidden={!open}
      inert={!open || undefined}
      className={cn("fixed inset-0 z-[60]", !open && "pointer-events-none", className)}
    >
      <div
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-[#0d1b14]/55 backdrop-blur-[5px] transition-opacity duration-300 ease-[var(--ease-standard)]",
          open ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          ...(dragging ? { transform: `translateY(${dragY}px)` } : null),
          ...(textured
            ? {
                backgroundImage:
                  "radial-gradient(ellipse 100% 55% at 50% 0%, color-mix(in srgb, var(--color-premium) 26%, transparent), transparent 72%), radial-gradient(ellipse 70% 40% at 100% 100%, color-mix(in srgb, var(--color-accent) 9%, transparent), transparent 70%), linear-gradient(180deg, color-mix(in srgb, var(--color-surface-raised) 94%, transparent), color-mix(in srgb, var(--color-surface) 97%, transparent))",
                backgroundSize: "100% 100%, 100% 100%, 100% 100%",
              }
            : null),
        }}
        className={cn(
          textured
            ? "bg-surface border-premium/50 border-t shadow-[0_-24px_70px_-10px_rgba(15,30,22,0.45),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-2xl"
            : "bg-bg",
          "absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col rounded-t-[var(--m-radius-hero)]",
          // `invisible` when closed (flips only after the slide-out finishes): translate-y-full alone parks the panel just
          // below the fixed layer, and when Android's URL bar collapses mid-scroll the layer's bottom edge lifts and the
          // closed sheet peeks up over the tab bar.
          !dragging && "transition-[transform,visibility] duration-300 ease-[var(--ease-standard)]",
          !dragging && (open ? "visible translate-y-0" : "invisible translate-y-full"),
          panelClassName,
        )}
      >
        <div
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          className="touch-none shrink-0 px-[var(--gutter)] pt-2.5"
        >
          <div aria-hidden className={cn("mx-auto h-1 w-10 rounded-full", textured ? "bg-premium" : "bg-border-strong")} />
          {header ? (
            header(titleId)
          ) : (
            <div className="flex min-h-12 items-center justify-between">
              <h2 id={titleId} className="text-h4">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="text-fg-muted hover:bg-surface -mr-2 flex size-11 items-center justify-center rounded-full transition-colors"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
          )}
        </div>
        <div className="no-scrollbar overflow-y-auto overscroll-contain px-[var(--gutter)] pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}
