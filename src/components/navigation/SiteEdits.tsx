"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { THEME_FIELDS, hiddenCss, type SiteEdits as SiteEditsData } from "@/lib/siteEdits";

declare global {
  interface Window {
    /** Admin visual editor hooks: original wording of every replaced text node, and a way to re-apply a draft. */
    __seOrig?: WeakMap<Text, string>;
    __seApply?: (edits: SiteEditsData) => void;
  }
}

/** The original path of a photo, however Next's optimiser has rewritten its address (`/_next/image?url=%2Fhome%2Fx.webp&w=…`). */
export function originalImagePath(src: string): string {
  try {
    const url = new URL(src, window.location.origin);
    if (url.pathname === "/_next/image") return url.searchParams.get("url") ?? src;
    return url.origin === window.location.origin ? url.pathname + url.search : url.href;
  } catch {
    return src;
  }
}

/** The photo a CSS background-image points at, as its original path — or null when the element has no photo background. */
export function backgroundOriginal(el: HTMLElement): string | null {
  const bg = getComputedStyle(el).backgroundImage;
  const m = bg && bg !== "none" ? bg.match(/url\((["']?)(.*?)\1\)/) : null;
  return m && !m[2].startsWith("data:") ? originalImagePath(m[2]) : null;
}

/** Where an element sits inside the public page — "div:nth-child(2) > section:nth-child(3)" — so it can be hidden again later. Null when it isn't inside the page. */
export function pagePosition(el: Element): string | null {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node.parentElement) {
    const parent: Element = node.parentElement;
    parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${Array.prototype.indexOf.call(parent.children, node) + 1})`);
    if (parent.classList.contains("public-site")) return parts.join(" > ");
    node = parent;
  }
  return null;
}

function applyBackgrounds(root: Element, images: Record<string, string>) {
  if (Object.keys(images).length === 0 && !root.querySelector("[data-se-bg-orig]")) return;
  root.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (el instanceof HTMLImageElement) return;
    const marked = el.dataset.seBgOrig;
    const original = marked ?? backgroundOriginal(el);
    if (!original) return;
    const replacement = images[original];
    if (replacement === undefined) {
      if (marked) {
        el.style.removeProperty("background-image");
        delete el.dataset.seBgOrig;
      }
      return;
    }
    el.dataset.seBgOrig = original;
    const wanted = `url("${replacement}")`;
    if (el.style.backgroundImage !== wanted) el.style.setProperty("background-image", wanted, "important");
  });
}

function applyLinks(root: Element, links: Record<string, string>) {
  root.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
    const original = a.dataset.seHref ?? a.getAttribute("href") ?? "";
    const replacement = links[original];
    if (replacement === undefined) {
      if (a.dataset.seHref) {
        a.setAttribute("href", a.dataset.seHref);
        delete a.dataset.seHref;
        a.removeAttribute("target");
      }
      return;
    }
    a.dataset.seHref = original;
    if (a.getAttribute("href") !== replacement) a.setAttribute("href", replacement);
    if (/^https:/.test(replacement)) a.setAttribute("target", "_blank");
  });
}

function applyHidden(edits: SiteEditsData) {
  let style = document.getElementById("__se-hidden") as HTMLStyleElement | null;
  const css = hiddenCss(edits, window.location.pathname);
  if (!css) return style?.remove();
  if (!style) {
    style = document.createElement("style");
    style.id = "__se-hidden";
    document.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
}

function applyText(root: Element, text: Record<string, string>, orig: WeakMap<Text, string>) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script,style,noscript,textarea,[data-no-site-edit]")) return NodeFilter.FILTER_REJECT;
      return (node as Text).data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const original = orig.get(n) ?? n.data;
    const key = original.trim();
    const replacement = text[key];
    if (replacement === undefined) {
      if (orig.has(n) && n.data !== original) n.data = original;
      continue;
    }
    const lead = original.match(/^\s*/)?.[0] ?? "";
    const trail = original.match(/\s*$/)?.[0] ?? "";
    const next = lead + replacement + trail;
    if (!orig.has(n)) orig.set(n, original);
    if (n.data !== next) n.data = next;
  }
}

function applyImages(root: Element, images: Record<string, string>) {
  root.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    const original = img.dataset.seOrig ?? originalImagePath(img.currentSrc || img.getAttribute("src") || "");
    if (!original || original.startsWith("data:")) return;
    const replacement = images[original];
    if (replacement === undefined) {
      if (img.dataset.seOrig) {
        // Put the original back (the optimiser URL is rebuilt from the saved original).
        img.src = img.dataset.seOrig;
        img.removeAttribute("srcset");
        delete img.dataset.seOrig;
      }
      return;
    }
    img.dataset.seOrig = original;
    if (img.getAttribute("src") !== replacement) {
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.src = replacement;
    }
    const picture = img.parentElement;
    if (picture?.tagName === "PICTURE") picture.querySelectorAll("source").forEach((s) => s.setAttribute("srcset", replacement));
  });
}

/**
 * Applies the Admin's saved text and photo changes to the public pages. The pages themselves stay untouched: after they
 * render (and again whenever the page changes) every piece of text that matches a saved change is swapped, and every
 * matching photo is replaced. Mounted once in the public layout; renders nothing.
 */
export function SiteEdits({ edits }: { edits?: SiteEditsData }) {
  const pathname = usePathname();

  useEffect(() => {
    const orig = (window.__seOrig ??= new WeakMap());
    let current: SiteEditsData = { ...(edits ?? { text: {}, images: {}, theme: {} }), links: edits?.links ?? {}, hidden: edits?.hidden ?? [] };
    let frame = 0;

    function run() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const root = document.querySelector(".public-site") ?? document.body;
        applyText(root, current.text, orig);
        applyImages(root, current.images);
        applyBackgrounds(root, current.images);
        applyLinks(root, current.links ?? {});
        applyHidden(current);
      });
    }

    window.__seApply = (next) => {
      current = { ...next, links: next.links ?? {}, hidden: next.hidden ?? [] };
      // The public site sets its own colours on .public-site, so the live draft has to be set there too (and removed again on reset).
      const targets = [document.documentElement, document.querySelector<HTMLElement>(".public-site")].filter((t): t is HTMLElement => !!t);
      for (const { variable } of THEME_FIELDS) {
        const value = next.theme[variable];
        for (const t of targets) {
          if (value) t.style.setProperty(variable, value);
          else t.style.removeProperty(variable);
        }
      }
      run();
    };

    // Visitors with nothing saved do no work at all; inside the Admin editor preview the draft arrives through __seApply.
    const previewing = window.parent !== window;
    const hasWork = Object.keys(current.text).length + Object.keys(current.images).length + Object.keys(current.links ?? {}).length + (current.hidden?.length ?? 0) > 0;

    // Next's <Link> navigates from its own props, not the address in the page — so a changed link has to be followed by hand.
    const followChangedLink = (e: MouseEvent) => {
      if (previewing || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as Element | null)?.closest?.("a[data-se-href]") as HTMLAnchorElement | null;
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      const href = a.getAttribute("href") ?? "";
      if (a.target === "_blank") window.open(href, "_blank", "noopener");
      else window.location.assign(href);
    };
    document.addEventListener("click", followChangedLink, true);
    const observer = new MutationObserver(run);
    if (hasWork || previewing) {
      run();
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return () => {
      document.removeEventListener("click", followChangedLink, true);
      observer.disconnect();
      cancelAnimationFrame(frame);
      delete window.__seApply;
    };
  }, [edits, pathname]);

  return null;
}
