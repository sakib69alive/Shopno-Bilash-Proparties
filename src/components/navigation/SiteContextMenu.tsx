"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSearch } from "@/components/search/SearchContext";
import { PUBLIC_NAV_FOUNDER, PUBLIC_NAV_MORE, PUBLIC_NAV_PRIMARY, PUBLIC_PRIMARY_CTA } from "@/config/navigation";
import { cn } from "@/lib/utils";
import styles from "./SiteContextMenu.module.css";

type Item = { label: string; hint?: string; run: () => void; active?: boolean; accent?: boolean };
type Group = { title?: string; items: Item[] };

const NAV = [
  { label: "Home", href: "/" },
  ...PUBLIC_NAV_PRIMARY,
  PUBLIC_NAV_FOUNDER,
  ...PUBLIC_NAV_MORE.filter((i) => !i.href.includes("#")),
  { label: "Contact", href: PUBLIC_PRIMARY_CTA.href },
];

const WIDTH = 272;
const EDGE = 10;

/** Right-click on anything typed into, a text selection, or with Shift held keeps the browser's own menu. */
function keepNative(e: MouseEvent): boolean {
  if (e.shiftKey) return true;
  if (!window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches) return true;
  const t = e.target as HTMLElement | null;
  if (t?.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], [data-native-menu]")) return true;
  const sel = window.getSelection();
  return Boolean(sel && !sel.isCollapsed && sel.toString().trim());
}

/**
 * The public site's own right-click menu (desktop, fine pointer only): browser moves, the site's pages, and a few
 * handy actions, in a dark glass panel that opens from the cursor. Shift + right-click still opens the browser menu.
 */
export function SiteContextMenu({ companyName }: { companyName: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { openSearch } = useSearch();
  const panel = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ x: number; y: number; link: string | null } | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const close = useCallback(() => {
    setState(null);
    setPos(null);
    setCopied(false);
  }, []);

  useEffect(() => {
    function onMenu(e: MouseEvent) {
      if (keepNative(e)) return close();
      e.preventDefault();
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      setPos(null);
      setCopied(false);
      setState({ x: e.clientX, y: e.clientY, link: a?.href ?? null });
    }
    document.addEventListener("contextmenu", onMenu);
    return () => document.removeEventListener("contextmenu", onMenu);
  }, [close]);

  // Close on any outside press, Escape, scroll, resize, leaving the window or changing page.
  useEffect(() => {
    if (!state) return;
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [state, close]);

  useEffect(close, [pathname, close]);

  // Place it at the cursor, flipped to stay inside the window; it grows out of the corner nearest the cursor.
  useLayoutEffect(() => {
    if (!state || !panel.current) return;
    const h = panel.current.offsetHeight;
    const flipX = state.x + WIDTH + EDGE > window.innerWidth;
    const flipY = state.y + h + EDGE > window.innerHeight;
    const left = Math.max(EDGE, flipX ? state.x - WIDTH : state.x);
    const top = Math.max(EDGE, flipY ? Math.max(EDGE, state.y - h) : state.y);
    setPos({ left, top, origin: `${flipY ? "bottom" : "top"} ${flipX ? "right" : "left"}` });
    // Focus the panel itself (not an item), so arrow keys work without a highlight sitting on "Back".
    panel.current.focus({ preventScroll: true });
  }, [state]);

  if (!state) return null;

  const go = (fn: () => void) => () => {
    close();
    fn();
  };
  const copy = (text: string) => () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(close, 650);
    });
  };

  const groups: Group[] = [];
  if (state.link) {
    const link = state.link;
    groups.push({
      title: "Link",
      items: [
        { label: "Open in new tab", run: go(() => window.open(link, "_blank", "noopener")) },
        { label: copied ? "Link copied" : "Copy link", run: copy(link), accent: copied },
      ],
    });
  }
  groups.push({
    items: [
      { label: "Back", hint: "Alt ←", run: go(() => router.back()), accent: true },
      { label: "Forward", hint: "Alt →", run: go(() => router.forward()) },
      { label: "Reload", hint: "Ctrl R", run: go(() => window.location.reload()) },
    ],
  });
  groups.push({
    title: "Navigation",
    items: NAV.map((n) => ({
      label: n.label,
      active: n.href === "/" ? pathname === "/" : pathname.startsWith(n.href),
      run: go(() => router.push(n.href)),
    })),
  });
  groups.push({
    items: [
      { label: "Search the site", hint: "Ctrl K", run: go(openSearch) },
      ...(state.link ? [] : [{ label: copied ? "Link copied" : "Copy page link", run: copy(window.location.href), accent: copied }]),
    ],
  });

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const items = [...(panel.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div
      ref={panel}
      role="menu"
      aria-label="Site menu"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(styles.menu, pos && styles.open)}
      style={{ left: pos?.left ?? state.x, top: pos?.top ?? state.y, width: WIDTH, transformOrigin: pos?.origin }}
    >
      {groups.map((g, gi) => (
        <div key={gi} role="group" aria-label={g.title} className={styles.group}>
          {g.title && <p className={styles.title}>{g.title}</p>}
          {g.items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={item.run}
              aria-current={item.active ? "page" : undefined}
              className={cn(styles.item, item.accent && styles.accent, item.active && styles.active)}
            >
              <span>{item.label}</span>
              {item.hint && <kbd className={styles.kbd}>{item.hint}</kbd>}
            </button>
          ))}
        </div>
      ))}
      <p className={styles.foot}>
        © {new Date().getFullYear()} {companyName}
        <span>Shift + right-click for browser menu</span>
      </p>
    </div>
  );
}
