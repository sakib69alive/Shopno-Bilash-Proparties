/**
 * Pure helpers behind Admin → Visitors: how a visit arrived, what device it
 * came from, and where (from the hosting provider's IP-geo headers). No IP
 * address is ever stored — only the country/city the host already resolved.
 */

export const VISIT_SOURCES = ["qr", "search", "social", "campaign", "referral", "direct"] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

export const SOURCE_LABELS: Record<VisitSource, string> = {
  qr: "QR code scan",
  search: "Search engine (Google etc.)",
  social: "Social media (Facebook etc.)",
  campaign: "Ad / campaign link",
  referral: "Link on another website",
  direct: "Typed the address / direct",
};

export const SOURCE_HINTS: Record<VisitSource, string> = {
  qr: "Scanned one of your printed QR codes.",
  search: "Found you by searching on Google, Bing and similar.",
  social: "Clicked a link on Facebook, Instagram, YouTube and similar.",
  campaign: "Came through a paid ad or a link with ad tracking (utm / gclid / fbclid).",
  referral: "Clicked a link on some other website.",
  direct: "Typed the website address, used a bookmark, or tapped a link inside an app that hides where it came from (e.g. WhatsApp, SMS).",
};

const SEARCH_HOSTS = /(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.[a-z.]+|duckduckgo\.com|yandex\.[a-z.]+|baidu\.com|ecosia\.org|startpage\.com|search\.brave\.com|googlequicksearchbox)$/i;
const SOCIAL_HOSTS = /(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com|instagram\.com|threads\.net|t\.co|twitter\.com|x\.com|linkedin\.com|lnkd\.in|youtube\.com|youtu\.be|tiktok\.com|pinterest\.[a-z.]+|reddit\.com|whatsapp\.com|wa\.me|imo\.im|com\.facebook\.katana|com\.facebook\.orca|com\.instagram\.android)$/i;

export interface AttributionInput {
  referrerHost: string;
  qr: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  /** "g" = Google Ads click id seen, "f" = Facebook click id seen. */
  adClick: string;
}

export function classifySource(input: AttributionInput): VisitSource {
  if (input.qr) return "qr";
  if (input.utmSource || input.utmMedium || input.utmCampaign || input.adClick) return "campaign";
  const host = input.referrerHost;
  if (!host) return "direct";
  if (SEARCH_HOSTS.test(host)) return "search";
  if (SOCIAL_HOSTS.test(host)) return "social";
  return "referral";
}

/** Text a visitor's browser sent: keep it short and printable. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[^\p{L}\p{N} ._:/\-+&]/gu, "").trim().slice(0, max);
}

/** A QR label as it appears in /q/<label>: lowercase letters, digits and dashes. */
export function cleanQrLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

export function deviceFrom(agent: string): string {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(agent)) return "Tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(agent)) return "Phone";
  return "Computer";
}

export function browserFrom(agent: string): string {
  if (/FBAN|FBAV|FB_IAB/i.test(agent)) return "Facebook app";
  if (/Instagram/i.test(agent)) return "Instagram app";
  if (/Edg|EdgiOS|EdgA/i.test(agent)) return "Edge";
  if (/OPR|Opera/i.test(agent)) return "Opera";
  if (/SamsungBrowser/i.test(agent)) return "Samsung Internet";
  if (/Chrome|CriOS/i.test(agent)) return "Chrome";
  if (/Firefox|FxiOS/i.test(agent)) return "Firefox";
  if (/Safari/i.test(agent)) return "Safari";
  return "Other";
}

export function isBot(agent: string): boolean {
  return !agent || /bot|crawl|spider|slurp|preview|lighthouse|headless|pagespeed|facebookexternalhit|embedly|monitor|curl|wget|python|node-fetch|axios/i.test(agent);
}

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    return null;
  }
})();

function countryName(code: string): string {
  if (!/^[A-Z]{2}$/i.test(code)) return "";
  try {
    return regionNames?.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function decodeHeader(value: string | null): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Netlify (`x-nf-geo`, base64 JSON), Vercel (`x-vercel-ip-*`) and
 * Cloudflare (`cf-ipcountry`) all hand the server a country — and usually a
 * city — resolved from the visitor's IP. On localhost none are present.
 */
export function geoFrom(headers: Headers): { country: string; city: string } {
  const nf = headers.get("x-nf-geo");
  if (nf) {
    try {
      const json = JSON.parse(Buffer.from(nf, "base64").toString("utf8")) as {
        city?: string;
        country?: { code?: string; name?: string };
        subdivision?: { name?: string };
      };
      const country = json.country?.name || countryName(json.country?.code ?? "");
      const city = json.city || json.subdivision?.name || "";
      if (country) return { country: cleanText(country, 60), city: cleanText(city, 60) };
    } catch {
      // fall through to the other headers
    }
  }
  const code = headers.get("x-country") || headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry") || "";
  const city = decodeHeader(headers.get("x-vercel-ip-city") || headers.get("cf-ipcity"));
  return { country: countryName(code), city: cleanText(city, 60) };
}
