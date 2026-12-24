/**
 * One letterhead for every email the website sends. Written for mail apps, not browsers: tables and inline styles only,
 * and a plain-text copy made from the same content. Every value is escaped, because visitors type some of them.
 */

export interface EmailLink {
  label: string;
  href: string;
}

export type EmailBlock =
  | { heading: string }
  /** Label and value, one under another. */
  | { rows: [string, string][] }
  /** Big numbers side by side. */
  | { stats: [string, string][] }
  /** A visitor's own words. */
  | { quote: string }
  | { items: { title: string; detail?: string; value?: string; link?: EmailLink }[] }
  | { note: string };

export interface EmailContent {
  /** Short label above the title, e.g. "New enquiry". */
  kicker: string;
  title: string;
  intro?: string;
  urgent?: boolean;
  blocks: EmailBlock[];
  /** Last words, after the figures and before the buttons. */
  closing?: string;
  buttons?: EmailLink[];
}

const SITE_FALLBACK = "https://shopnobilashproparties.netlify.app";
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || SITE_FALLBACK).replace(/\/$/, "");
export const dhakaTime = (date = new Date()) => date.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

// Black and white only: weight, space and lines do the work colour would.
const INK = "#0a0a0a";
const MUTED = "#737373";
const LINE = "#e5e5e5";
const SOFT = "#f5f5f5";
const FONT = "'Hind Siliguri','Noto Sans Bengali',-apple-system,Segoe UI,Helvetica,Arial,sans-serif";
// No letter spacing: it pulls Bangla conjuncts apart in some mail apps.
const LABEL = `font-size:12px;font-weight:700;text-transform:uppercase`;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const table = (inner: string, style = "") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;${style}">${inner}</table>`;
const link = (l: EmailLink, style: string) => `<a href="${esc(l.href)}" style="${style}">${esc(l.label)}</a>`;

function block(b: EmailBlock): string {
  if ("heading" in b) return `<p style="margin:32px 0 0;padding:0 0 10px;border-bottom:2px solid ${INK};${LABEL};color:${INK}">${esc(b.heading)}</p>`;
  if ("note" in b) return `<p style="margin:14px 0 0;font-size:14px;line-height:1.6;color:${MUTED}">${esc(b.note)}</p>`;
  if ("quote" in b) return `<div style="margin:14px 0 0;padding:18px 20px;background:${SOFT};border-radius:10px;font-size:15px;line-height:1.7;white-space:pre-wrap;word-break:break-word">${esc(b.quote)}</div>`;
  if ("stats" in b) {
    // The first figure is the headline one: white on black.
    const cell = ([label, value]: [string, string], i: number) =>
      `<td width="${Math.floor(100 / b.stats.length)}%" style="padding:18px 14px;vertical-align:top;border:1px solid ${i ? LINE : INK};background:${i ? "#ffffff" : INK}"><div style="font-size:22px;font-weight:800;letter-spacing:-0.5px;color:${i ? INK : "#ffffff"}">${esc(value)}</div><div style="margin-top:6px;font-size:12px;color:${i ? MUTED : "#bdbdbd"}">${esc(label)}</div></td>`;
    return table(`<tr>${b.stats.map(cell).join("")}</tr>`, "margin:22px 0 0");
  }
  if ("rows" in b) {
    const row = ([label, value]: [string, string]) =>
      `<tr><td style="padding:13px 12px 13px 0;border-bottom:1px solid ${LINE};width:30%;vertical-align:top;${LABEL};color:${MUTED}">${esc(label)}</td><td style="padding:12px 0;border-bottom:1px solid ${LINE};font-size:15px;font-weight:600;word-break:break-word">${esc(value)}</td></tr>`;
    return table(b.rows.map(row).join(""), "margin:14px 0 0");
  }
  const item = (i: Extract<EmailBlock, { items: unknown }>["items"][number]) =>
    `<tr><td style="padding:14px 0;border-bottom:1px solid ${LINE};vertical-align:top"><div style="font-size:15px;font-weight:700">${esc(i.title)}</div>${i.detail ? `<div style="margin-top:3px;font-size:13px;color:${MUTED}">${esc(i.detail)}</div>` : ""}</td><td style="padding:14px 0 14px 12px;border-bottom:1px solid ${LINE};text-align:right;vertical-align:top;white-space:nowrap">${i.value ? `<div style="font-size:16px;font-weight:800">${esc(i.value)}</div>` : ""}${i.link ? `<div style="margin-top:6px">${link(i.link, `display:inline-block;padding:5px 12px;border:1px solid ${INK};border-radius:999px;font-size:12px;font-weight:700;color:${INK};text-decoration:none`)}</div>` : ""}</td></tr>`;
  return table(b.items.map(item).join(""));
}

function html(c: EmailContent, now: Date): string {
  const buttons = (c.buttons ?? [])
    .map((b, i) => link(b, `display:inline-block;margin:0 8px 10px 0;padding:13px 24px;border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;border:1.5px solid ${INK};${i === 0 ? `background:${INK};color:#ffffff` : `background:#ffffff;color:${INK}`}`))
    .join("");
  // One solid picture of the real logo (white on the header's black), so dark modes leave it alone.
  const brand = `<img src="${siteUrl()}/brand/sb-email-logo.png" width="180" alt="Shopno Bilash Properties" style="display:block;margin:0 auto;width:180px;height:auto;border:0;color:#ffffff;font-size:17px;font-weight:800">`;
  const label = c.urgent
    ? `<span style="display:inline-block;padding:6px 12px;background:${INK};border-radius:4px;${LABEL};color:#ffffff">&#9888; ${esc(c.kicker)}</span>`
    : `<span style="display:inline-block;padding:5px 12px;border:1px solid ${INK};border-radius:999px;${LABEL};color:${INK}">${esc(c.kicker)}</span>`;
  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${SOFT};font-family:${FONT};color:${INK}">
${table(
  `<tr><td align="center" style="padding:28px 12px"><div style="max-width:600px;margin:0 auto;text-align:left;background:#ffffff;border:1px solid ${LINE};border-radius:16px;overflow:hidden">
<div align="center" style="padding:24px 28px;text-align:center;background:${INK}">${brand}</div>
<div style="padding:30px 28px 26px">
<p style="margin:0">${label}</p>
<h1 style="margin:16px 0 0;font-size:26px;font-weight:800;line-height:1.35;letter-spacing:-0.3px;color:${INK}">${esc(c.title)}</h1>
${c.intro ? `<p style="margin:10px 0 0;font-size:15px;line-height:1.7;white-space:pre-line;color:${MUTED}">${esc(c.intro)}</p>` : ""}
${c.blocks.map(block).join("\n")}
${c.closing ? `<p style="margin:28px 0 0;font-size:15px;line-height:1.7;white-space:pre-line">${esc(c.closing)}</p>` : ""}
${buttons ? `<div style="margin-top:30px">${buttons}</div>` : ""}
</div>
<div style="padding:18px 28px;border-top:1px solid ${LINE};font-size:12px;line-height:1.8;color:${MUTED}"><strong style="color:${INK}">Shopno Bilash Properties</strong><br>${esc(dhakaTime(now))} (Dhaka) · Website থেকে স্বয়ংক্রিয়ভাবে পাঠানো</div>
</div></td></tr>`,
)}
</body></html>`;
}

function text(c: EmailContent, now: Date): string {
  const lines = [c.title, ...(c.intro ? [c.intro] : [])];
  for (const b of c.blocks) {
    if ("heading" in b) lines.push("", `■ ${b.heading}`);
    else if ("note" in b) lines.push(b.note);
    else if ("quote" in b) lines.push("", b.quote);
    else if ("rows" in b) lines.push("", ...b.rows.map(([l, v]) => `${l}: ${v}`));
    else if ("stats" in b) lines.push("", ...b.stats.map(([l, v]) => `${l}: ${v}`));
    else lines.push(...b.items.map((i) => `- ${[i.title, i.detail, i.value, i.link?.href].filter(Boolean).join(" | ")}`));
  }
  if (c.closing) lines.push("", c.closing);
  lines.push("", ...(c.buttons ?? []).map((b) => `${b.label}: ${b.href}`), "", `Shopno Bilash Properties · ${dhakaTime(now)} (Dhaka)`);
  return lines.join("\n");
}

export const renderEmail = (content: EmailContent, now = new Date()) => ({ html: html(content, now), text: text(content, now) });
