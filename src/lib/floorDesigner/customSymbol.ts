import { uid, type CustomSymbol } from "./types";

const BLOCKED_TAGS = new Set(["script", "foreignobject", "iframe", "object", "embed", "style", "audio", "video", "animate", "set", "animatetransform", "image", "a"]);

/**
 * Turns an uploaded .svg into a library symbol. Only drawing shapes survive: scripts, event handlers, external links,
 * embedded pictures and styles are stripped, so an uploaded file can never run code in the admin or in an exported plan.
 */
export function symbolFromSvg(fileName: string, text: string): CustomSymbol {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) throw new Error("That file isn't a readable SVG.");

  let w = 0;
  let h = 0;
  let minX = 0;
  let minY = 0;
  const vb = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (vb && vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) [minX, minY, w, h] = vb;
  else {
    w = parseFloat(svg.getAttribute("width") ?? "");
    h = parseFloat(svg.getAttribute("height") ?? "");
  }
  if (!(w > 0 && h > 0)) throw new Error("The SVG needs a viewBox (or width and height).");

  const clean = (node: Element) => {
    for (const child of Array.from(node.children)) {
      if (BLOCKED_TAGS.has(child.nodeName.toLowerCase())) {
        child.remove();
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();
        if (name.startsWith("on") || name === "style" || ((name === "href" || name === "xlink:href") && !value.startsWith("#")) || value.startsWith("javascript:") || /url\(\s*['"]?(?!#)/.test(value)) child.removeAttribute(attr.name);
      }
      clean(child);
    }
  };
  clean(svg);

  const inner = new XMLSerializer().serializeToString(svg).replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  if (!inner.trim()) throw new Error("The SVG has nothing to draw.");
  // Rescale so the symbol's longest side is 100 cm, and move its viewBox origin to 0,0.
  const k = 100 / Math.max(w, h);
  const markup = `<g transform="scale(${+k.toFixed(5)}) translate(${-minX} ${-minY})">${inner}</g>`;
  return { id: `custom-${uid()}`, name: fileName.replace(/\.svg$/i, "").slice(0, 40) || "Custom symbol", w: Math.round(w * k * 10) / 10, h: Math.round(h * k * 10) / 10, markup };
}
