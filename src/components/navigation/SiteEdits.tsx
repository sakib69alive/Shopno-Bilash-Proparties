"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { THEME_FIELDS, type SiteEdits as SiteEditsData } from "@/lib/siteEdits";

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
    let current: SiteEditsData = edits ?? { text: {}, images: {}, theme: {} };
    let frame = 0;

    function run() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const root = document.querySelector(".public-site") ?? document.body;
        applyText(root, current.text, orig);
        applyImages(root, current.images);
      });
    }

    window.__seApply = (next) => {
      current = next;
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
    const hasWork = Object.keys(current.text).length + Object.keys(current.images).length > 0;
    const observer = new MutationObserver(run);
    if (hasWork || previewing) {
      run();
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      delete window.__seApply;
    };
  }, [edits, pathname]);

  return null;
}
