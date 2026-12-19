"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, ExternalLink } from "lucide-react";

/**
 * Builds a QR code entirely in the browser (no outside service) and offers
 * it as SVG (sharp at any size — best for print) or PNG. The address inside
 * is `<site>/q/<name>[/<page>]`, which the website counts as a QR visit
 * under that name (see `app/q/[...slug]/route.ts`).
 */

const PAGES = [
  { value: "", label: "Home page" },
  { value: "projects", label: "Projects" },
  { value: "properties", label: "Properties" },
  { value: "contact", label: "Contact" },
  { value: "about", label: "About" },
  { value: "landowners", label: "Landowners" },
];

const PNG_SIZES = [512, 1024, 2048, 4096];

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

function cleanBase(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function buildSvg(text: string, fg: string, bg: string, logoSvg: string | null): string {
  const qr = QRCode.create(text, { errorCorrectionLevel: logoSvg ? "H" : "M" });
  const count = qr.modules.size;
  const margin = 4;
  const size = count + margin * 2;

  // Logo hole: about 22% of the code, kept clear so the modules under it don't fight the mark.
  const hole = logoSvg ? Math.ceil(count * 0.22) | 1 : 0;
  const holeStart = Math.floor((count - hole) / 2);
  const inHole = (r: number, c: number) => hole > 0 && r >= holeStart && r < holeStart + hole && c >= holeStart && c < holeStart + hole;

  let path = "";
  for (let r = 0; r < count; r += 1) {
    let c = 0;
    while (c < count) {
      if (qr.modules.get(r, c) && !inHole(r, c)) {
        const start = c;
        while (c < count && qr.modules.get(r, c) && !inHole(r, c)) c += 1;
        path += `M${start + margin} ${r + margin}h${c - start}v1h${start - c}z`;
      } else {
        c += 1;
      }
    }
  }

  let logo = "";
  if (logoSvg) {
    const x = holeStart + margin;
    const pad = hole * 0.14;
    const markH = hole - pad * 2;
    const markW = markH * (270 / 456);
    const data = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(logoSvg)))}`;
    logo =
      `<rect x="${x}" y="${x}" width="${hole}" height="${hole}" rx="${hole * 0.18}" fill="${bg}"/>` +
      `<image href="${data}" x="${x + (hole - markW) / 2}" y="${x + pad}" width="${markW}" height="${markH}"/>`;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 10}" height="${size * 10}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="${bg}"/>` +
    `<path d="${path}" fill="${fg}"/>` +
    logo +
    `</svg>`
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function QrStudio({ siteUrl }: { siteUrl: string }) {
  const [base, setBase] = useState(siteUrl);
  const [name, setName] = useState("flyer");
  const [page, setPage] = useState("");
  const [tracked, setTracked] = useState(true);
  const [fg, setFg] = useState("#1f3d33");
  const [bg, setBg] = useState("#ffffff");
  const [withLogo, setWithLogo] = useState(true);
  const [pngSize, setPngSize] = useState(2048);
  const [iconSvg, setIconSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's own address is only known after mount
    if (!siteUrl) setBase(window.location.origin);
    fetch("/brand/sb-icon.svg")
      .then((r) => (r.ok ? r.text() : null))
      .then((text) => setIconSvg(text))
      .catch(() => setIconSvg(null));
  }, [siteUrl]);

  const label = slug(name) || "qr";
  const cleanedBase = cleanBase(base);
  const link = cleanedBase ? (tracked ? `${cleanedBase}/q/${label}${page ? `/${page}` : ""}` : `${cleanedBase}/${page}`) : "";
  const logoSvg = withLogo && iconSvg ? iconSvg.replace(/#141414/gi, fg) : null;

  const svg = useMemo(() => {
    if (!link) return "";
    try {
      return buildSvg(link, fg, bg, logoSvg);
    } catch {
      return "";
    }
  }, [link, fg, bg, logoSvg]);
  const preview = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";

  const isLocal = /localhost|127\.0\.0\.1|\.local\b/.test(cleanedBase);
  const lowContrast = Math.abs(luminance(fg) - luminance(bg)) < 0.45;
  const inverted = luminance(fg) > luminance(bg);
  const fileBase = `shopno-bilash-qr-${tracked ? label : "plain"}${page ? `-${page}` : ""}`;

  async function downloadPng() {
    if (!svg) return;
    setBusy(true);
    try {
      const img = new Image();
      img.decoding = "async";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("render"));
        img.src = preview;
      });
      const canvas = document.createElement("canvas");
      canvas.width = pngSize;
      canvas.height = pngSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, pngSize, pngSize);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) download(blob, `${fileBase}-${pngSize}px.png`);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the link is still visible to copy by hand.
    }
  }

  const field = "border-border bg-surface text-fg min-h-10 w-full rounded-md border px-3 text-sm";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="border-border bg-surface-raised flex flex-col gap-5 rounded-lg border p-4 sm:p-5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Website address</span>
          <input className={field} value={base} onChange={(e) => setBase(e.target.value)} placeholder="https://www.yourdomain.com" inputMode="url" />
          <span className="text-body-sm text-fg-muted">
            {isLocal
              ? "This is this computer's address — a code made with it only works here. Put your real domain (e.g. www.shopnobilash.com) once you buy it, or the live test address for now."
              : "The domain people will reach. Change it after buying a new domain and download the codes again."}
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-4" checked={tracked} onChange={(e) => setTracked(e.target.checked)} />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Count scans in Visitors (recommended)</span>
            <span className="text-body-sm text-fg-muted">Turn off only if you need a plain link to the page with nothing added.</span>
          </span>
        </label>

        {tracked && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Name for this QR code</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. flyer-december, banner-mirpur, newspaper-ad" maxLength={60} />
            <span className="text-body-sm text-fg-muted">
              Use a different name for each ad (flyer, banner, billboard, newspaper…) so Visitors shows which one people scanned. Saved as <strong className="text-fg">{label}</strong>.
            </span>
          </label>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Opens this page</span>
          <select className={field} value={page} onChange={(e) => setPage(e.target.value)}>
            {PAGES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Code colour</span>
            <input type="color" className="border-border h-10 w-full rounded-md border" value={fg} onChange={(e) => setFg(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Background</span>
            <input type="color" className="border-border h-10 w-full rounded-md border" value={bg} onChange={(e) => setBg(e.target.value)} />
          </label>
        </div>
        {(lowContrast || inverted) && (
          <p className="text-body-sm rounded-md border border-amber-500/40 bg-amber-500/10 p-3">
            {inverted
              ? "Light code on a dark background — many phone cameras can't read that. Use a dark code on a light background."
              : "The two colours are too close — some phones may fail to scan it. Pick a darker code colour or a lighter background."}
          </p>
        )}

        <label className="flex items-center gap-3">
          <input type="checkbox" className="size-4" checked={withLogo} onChange={(e) => setWithLogo(e.target.checked)} />
          <span className="text-sm font-medium">Company logo in the middle</span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">PNG size</span>
          <select className={field} value={pngSize} onChange={(e) => setPngSize(Number(e.target.value))}>
            {PNG_SIZES.map((s) => (
              <option key={s} value={s}>
                {s} × {s} px{s === 2048 ? " (flyers, posters)" : s === 4096 ? " (large banners)" : s === 512 ? " (Facebook / WhatsApp post)" : ""}
              </option>
            ))}
          </select>
          <span className="text-body-sm text-fg-muted">For printing at any size, SVG is best — it never gets blurry. Leave some white space around the code when you place it.</span>
        </label>
      </div>

      <div className="flex flex-col gap-4">
        <div className="border-border bg-surface-raised flex flex-col items-center gap-4 rounded-lg border p-4 sm:p-5">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a generated data: SVG, not a site image
            <img src={preview} alt={`QR code for ${link}`} className="aspect-square w-full max-w-[300px] rounded-md" />
          ) : (
            <div className="text-fg-muted flex aspect-square w-full max-w-[300px] items-center justify-center rounded-md border border-dashed text-sm">Enter the website address</div>
          )}
          <p className="text-fg w-full text-center text-sm break-all">{link || "—"}</p>
          <div className="grid w-full grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!svg}
              onClick={() => download(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`], { type: "image/svg+xml" }), `${fileBase}.svg`)}
              className="bg-accent text-accent-foreground hover:bg-accent-strong inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium disabled:opacity-50"
            >
              <Download aria-hidden className="size-4" /> SVG
            </button>
            <button
              type="button"
              disabled={!svg || busy}
              onClick={downloadPng}
              className="bg-accent text-accent-foreground hover:bg-accent-strong inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium disabled:opacity-50"
            >
              <Download aria-hidden className="size-4" /> PNG
            </button>
            <button type="button" disabled={!link} onClick={copyLink} className="border-border hover:bg-surface inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3 text-sm disabled:opacity-50">
              {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />} {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={link || undefined}
              target="_blank"
              rel="noreferrer"
              className="border-border hover:bg-surface inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3 text-sm"
            >
              <ExternalLink aria-hidden className="size-4" /> Test link
            </a>
          </div>
          <p className="text-body-sm text-fg-muted">
            Tip: test by scanning the code on screen with a phone before printing. Your own scan won&apos;t be counted if that phone is signed in to the admin panel.
          </p>
        </div>
      </div>
    </div>
  );
}
