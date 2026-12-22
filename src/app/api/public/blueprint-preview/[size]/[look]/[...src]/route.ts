import type { NextRequest } from "next/server";
import sharp from "sharp";
import { publicBlueprintPath } from "@/lib/blueprintPreview";
import { sanitizeSvg } from "@/lib/svgSanitize";
import { readFromAnyStore } from "@/lib/uploadStore";

export const runtime = "nodejs";

/**
 * Everything that picks the picture is part of the PATH, never the query string: Netlify's CDN leaves unknown query parameters out of
 * its cache key, so with `?src=…` every plan was served whichever preview had been cached first.
 */
export async function GET(_request: NextRequest, context: { params: Promise<{ size: string; look: string; src: string[] }> }): Promise<Response> {
  const { size, look, src } = await context.params;
  const path = publicBlueprintPath(`/uploads/${src.join("/")}`);
  if (!path || (size !== "card" && size !== "detail") || (look !== "mono" && look !== "plain")) return new Response(null, { status: 404 });

  try {
    const original = await readFromAnyStore(path);
    if (!original || original.length > 1024 * 1024) return new Response(null, { status: 404 });
    const svg = sanitizeSvg(original.toString("utf8"));
    if (!svg) return new Response(null, { status: 404 });
    // The hosting server has no fonts, so live lettering would be drawn as empty boxes. The viewer shows the original instead.
    if (/<text[\s>]/i.test(svg)) return new Response(null, { status: 404 });

    const input = Buffer.from(svg);
    const options = { limitInputPixels: 16_000_000 };
    const { width, height } = await sharp(input, options).metadata();
    const longest = Math.max(width ?? 0, height ?? 0);
    if (!longest) return new Response(null, { status: 404 });

    const mono = look === "mono";
    const edge = size === "detail" ? 2560 : 1600;
    // Render the paths at the target resolution before sending a bitmap to the phone.
    const density = Math.min(1200, Math.max(1, Math.ceil(72 * edge / longest)));
    let pipeline = sharp(input, { ...options, density }).resize({ width: edge, height: edge, fit: "inside" });
    // White-on-transparent drawn here, at full resolution — a CSS invert on a small bitmap made the edges look rough.
    if (mono) pipeline = pipeline.grayscale().negate({ alpha: false });
    const preview = await pipeline.webp({ lossless: true }).toBuffer();

    return new Response(new Uint8Array(preview), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    // The original image remains the viewer's fallback if a preview cannot be made.
    return new Response(null, { status: 404 });
  }
}
