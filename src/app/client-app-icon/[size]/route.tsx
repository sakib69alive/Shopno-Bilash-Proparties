import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// The installed client-app icon: the light Shopno Bilash building mark on the brand black, read from the same
// vector file the site uses so the app icon can never drift from the logo.
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (size !== "192" && size !== "512") return new Response(null, { status: 404 });

  const dimension = Number(size);
  const svg = await readFile(path.join(process.cwd(), "public/brand/sb-icon-white.svg"), "utf8");
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  // 512 is also the maskable icon, so the mark stays inside the safe zone (the middle ~60%).
  const markHeight = dimension * 0.56;
  const markWidth = markHeight * (270 / 456);

  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#141414" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser */}
      <img src={src} width={markWidth} height={markHeight} alt="" />
    </div>,
    { width: dimension, height: dimension },
  );
}
