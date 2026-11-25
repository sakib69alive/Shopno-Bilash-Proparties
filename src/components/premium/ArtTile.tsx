import { useId } from "react";

export type ArtPalette = "terracotta" | "forest" | "sand" | "ink" | "clay";

/* Colours are taken from the home-page courtyard photograph: fired brick,
   shaded teak/forest, warm limestone and the golden light in the doorway. */
const PALETTES: Record<ArtPalette, { bg: string; bg2: string; tile: string; line: string; glow: string }> = {
  terracotta: { bg: "#a94f33", bg2: "#7d3623", tile: "#d58a62", line: "#e6a982", glow: "#f8dfb0" },
  forest: { bg: "#254434", bg2: "#14261d", tile: "#4a7560", line: "#6c9680", glow: "#f2d390" },
  sand: { bg: "#dbc9a4", bg2: "#bfa77a", tile: "#a98f5f", line: "#8f774a", glow: "#fff3d6" },
  ink: { bg: "#1c2a22", bg2: "#0e1712", tile: "#3b5546", line: "#58735f", glow: "#f0c978" },
  clay: { bg: "#e4b392", bg2: "#c98a66", tile: "#b86a47", line: "#a85a39", glow: "#fff0d2" },
};
const ORDER: ArtPalette[] = ["terracotta", "forest", "sand", "ink", "clay"];

function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function paletteFor(seed: string): ArtPalette {
  return ORDER[hash(seed) % ORDER.length];
}

/**
 * Brand artwork used in place of photography: a fired-brick "jali"
 * breeze-block wall (the motif from the home-page courtyard) with a softly
 * lit arched doorway. Colour and doorway width come from the seed so each
 * project or unit is distinct but always on-brand.
 */
export function ArtTile({ seed, palette, className }: { seed: string; palette?: ArtPalette; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const p = PALETTES[palette ?? paletteFor(seed)];
  const h = hash(seed + "d");
  const half = 54 + (h % 26); // arch half-width
  const cx = 150 + ((h >> 5) % 100); // arch centre
  const top = 118 + ((h >> 9) % 34);

  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className={className}>
      <defs>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.bg} />
          <stop offset="1" stopColor={p.bg2} />
        </linearGradient>
        <pattern id={`j${uid}`} width="36" height="36" patternUnits="userSpaceOnUse">
          <rect x="1.5" y="1.5" width="33" height="33" rx="3" fill="none" stroke={p.line} strokeWidth="1.2" opacity=".55" />
          <g transform="translate(18 18)" fill={p.tile} opacity=".7">
            <ellipse rx="10" ry="3.4" />
            <ellipse rx="10" ry="3.4" transform="rotate(45)" />
            <ellipse rx="10" ry="3.4" transform="rotate(90)" />
            <ellipse rx="10" ry="3.4" transform="rotate(135)" />
          </g>
        </pattern>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.glow} />
          <stop offset="1" stopColor={p.glow} stopOpacity=".35" />
        </linearGradient>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset=".45" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#b${uid})`} />
      <rect width="400" height="300" fill={`url(#j${uid})`} />
      <path
        d={`M${cx - half} 300V${top + half}a${half} ${half} 0 0 1 ${half * 2} 0V300Z`}
        fill={`url(#g${uid})`}
        stroke={p.bg2}
        strokeWidth="6"
      />
      <path d={`M${cx} ${top} V300 M${cx - half} ${top + half + 40}H${cx + half}`} stroke={p.bg2} strokeWidth="2" opacity=".35" />
      <rect width="400" height="300" fill={`url(#s${uid})`} />
    </svg>
  );
}

/** Line-art floor plan for the dark blueprint panels. */
export function PlanArt({ className }: { className?: string }) {
  const line = { stroke: "#f4f1e8", strokeWidth: 5, fill: "none", strokeLinecap: "square" as const };
  const thin = { stroke: "#f4f1e8", strokeWidth: 1.4, fill: "none", opacity: 0.7 };
  return (
    <svg viewBox="0 0 440 320" aria-hidden className={className}>
      <path {...line} d="M12 12H292V150H428V308H12Z" />
      <path {...line} d="M150 12V120M12 170H150M150 170V308M292 150V250M292 250H428" />
      <path {...thin} d="M150 120A30 30 0 0 1 180 150" />
      <path {...thin} d="M292 205A34 34 0 0 0 326 250" />
      <rect {...thin} x="30" y="30" width="96" height="40" />
      <rect {...thin} x="170" y="170" width="100" height="60" />
      <rect {...thin} x="312" y="170" width="100" height="62" />
      <path {...thin} d="M176 30H280M176 44H280M176 58H280M176 72H280" />
      <g stroke="#f4f1e8" strokeWidth="1" opacity=".4" strokeDasharray="3 5">
        <path d="M12 330V4M150 330V4M292 330V4M428 330V4" />
      </g>
      <g fill="#cb963f">
        <circle cx="88" cy="140" r="5" />
        <circle cx="222" cy="86" r="5" />
        <circle cx="360" cy="200" r="5" />
      </g>
      <g fill="#f4f1e8" fontSize="11" opacity=".75">
        <text x="70" y="158">2.65</text>
        <text x="206" y="104">3.08</text>
        <text x="344" y="218">2.05</text>
      </g>
    </svg>
  );
}

/** Slowly turning ring of text, used over dark panels. */
export function ArcText({ text, className }: { text: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const line = `${text} · `;
  return (
    <svg viewBox="0 0 400 400" aria-hidden className={className}>
      <defs>
        <path id={`c${uid}`} d="M200 200m-160 0a160 160 0 1 1 320 0a160 160 0 1 1-320 0" />
      </defs>
      <g>
        <text fill="currentColor" fontSize="26" letterSpacing="6" fontWeight="600">
          <textPath href={`#c${uid}`} textLength="1000" lengthAdjust="spacing">{line}</textPath>
        </text>
      </g>
    </svg>
  );
}
