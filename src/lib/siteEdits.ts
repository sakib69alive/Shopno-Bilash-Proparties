/**
 * Changes the Admin makes in the Visual editor, applied on top of the public website.
 *
 * - `text`: the original wording (as it is written in the site) → the wording to show instead. Matched by exact text, so a
 *   phrase that appears in several places (e.g. "Enquire") changes everywhere at once.
 * - `images`: the original photo's path → the path of the replacement photo.
 * - `theme`: CSS colour variables, one per entry in `THEME_FIELDS`.
 * - `links`: where a button / link goes — the original address → the address to use instead (every link with that address).
 * - `hidden`: parts of a page the Admin hid, each as "<page path>|<position of the element in the page>" (see `hiddenCss`).
 *   Optional so settings saved before these existed still load.
 */
export interface SiteEdits {
  text: Record<string, string>;
  images: Record<string, string>;
  theme: Record<string, string>;
  links?: Record<string, string>;
  hidden?: string[];
}

export const EMPTY_SITE_EDITS: SiteEdits = { text: {}, images: {}, theme: {}, links: {}, hidden: [] };

/** A page position is only tag names, :nth-child(n) and ">" — nothing that could carry markup or break out of a CSS rule. */
const POSITION = /^[a-z0-9]+(:nth-child\(\d{1,3}\))?( > [a-z0-9]+(:nth-child\(\d{1,3}\))?){0,40}$/;
const SAFE_LINK = /^(\/(?!\/)|https:\/\/|tel:|mailto:|#)[^\s"'<>()]*$/;
const hiddenParts = (entry: string): [string, string] | null => {
  const i = entry.indexOf("|");
  if (i < 1) return null;
  const path = entry.slice(0, i);
  const position = entry.slice(i + 1);
  return path.startsWith("/") && path.length <= 200 && !/[\s"'<>]/.test(path) && POSITION.test(position) ? [path, position] : null;
};

/** CSS that hides this page's hidden parts. Positions are validated, so it is safe to inline. Empty when nothing is hidden here. */
export function hiddenCss(edits: SiteEdits | undefined, pathname: string): string {
  const rules: string[] = [];
  for (const entry of edits?.hidden ?? []) {
    const parts = hiddenParts(entry);
    if (parts && parts[0] === pathname) rules.push(`.public-site > ${parts[1]}{display:none !important}`);
  }
  return rules.join("\n");
}

export interface ThemeField {
  /** The CSS variable the public site is painted with. */
  variable: string;
  label: string;
  hint: string;
}

export const THEME_FIELDS: ThemeField[] = [
  { variable: "--color-accent", label: "Brand colour", hint: "Buttons, links, dark cards" },
  { variable: "--color-bg", label: "Page background", hint: "The main background" },
  { variable: "--color-surface", label: "Soft background", hint: "Panels and cards behind content" },
  { variable: "--color-fg", label: "Text colour", hint: "Headings and body text" },
];

const HEX = /^#[0-9a-f]{6}$/i;
const MAX_ENTRIES = 600;
const MAX_KEY = 400;
const MAX_VALUE = 2000;

/** Cleans anything that arrives from the editor: keeps only well-formed entries, so a bad value can never reach the public pages. */
export function sanitizeSiteEdits(input: unknown): SiteEdits {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof SiteEdits, unknown>>;
  const out: SiteEdits = { text: {}, images: {}, theme: {}, links: {}, hidden: [] };

  const entries = (value: unknown): [string, string][] =>
    value && typeof value === "object"
      ? Object.entries(value as Record<string, unknown>)
          .filter((e): e is [string, string] => typeof e[1] === "string")
          .slice(0, MAX_ENTRIES)
      : [];

  for (const [key, value] of entries(raw.text)) {
    const k = key.trim();
    if (k && k.length <= MAX_KEY && value.length <= MAX_VALUE && value.trim() !== k) out.text[k] = value;
  }
  for (const [key, value] of entries(raw.images)) {
    const v = value.trim();
    if (key.length <= MAX_KEY && v.length <= MAX_VALUE && /^(\/(?!\/)|https:\/\/)/.test(v) && !/[\s"'<>()]/.test(v)) out.images[key] = v;
  }
  for (const [key, value] of entries(raw.links)) {
    const v = value.trim();
    if (key.length <= MAX_KEY && v.length <= MAX_VALUE && SAFE_LINK.test(v) && v !== key) out.links![key] = v;
  }
  const hidden = Array.isArray(raw.hidden) ? raw.hidden : [];
  for (const entry of hidden.slice(0, MAX_ENTRIES)) {
    if (typeof entry === "string" && hiddenParts(entry) && !out.hidden!.includes(entry)) out.hidden!.push(entry);
  }
  const allowed = new Set(THEME_FIELDS.map((f) => f.variable));
  for (const [key, value] of entries(raw.theme)) {
    if (allowed.has(key) && HEX.test(value)) out.theme[key] = value.toLowerCase();
  }
  return out;
}

/** The `<style>` text that paints the saved theme colours; empty when none are set. Values are validated hex, so it is safe to inline. */
export function themeCss(edits: SiteEdits | undefined): string {
  const entries = Object.entries(edits?.theme ?? {}).filter(([k, v]) => THEME_FIELDS.some((f) => f.variable === k) && HEX.test(v));
  if (entries.length === 0) return "";
  const body = entries.map(([k, v]) => `${k}:${v}`).join(";");
  // Must out-rank the cream defaults in globals.css (`:root:not([data-theme]) .public-site`, specificity 0,3,0) or saved colours never show.
  return `:root,.public-site,div.public-site,:root:root:root div.public-site.public-site{${body}}`;
}
