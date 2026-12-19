# Shopno Bilash Properties — Dark Theme Design Brief

Status: direction brief (Dec 2026). Not yet implemented. Backup of the previous
light UI: git tag `ui-backup-2026-12-15`.

---

## 1. The expression in one line

**"An architect's gallery at night."**
A dark, quiet, confident site where the buildings glow out of the darkness. You don't
get "sold to". The site feels like it belongs to a developer who doesn't need to shout.

Feeling words: *quiet luxury, architectural, nocturnal, gallery-like, restrained,
confident, warm (not cold).*

The first 3 seconds: a near-black screen, a building at blue hour with warm lit
windows fades up, the logo's curved line draws itself, and one large headline
appears. Silence and space do the work.

Never: gamer-black, neon, gold glitter, glassmorphism, gradients, busy grids.

---

## 2. Color

Warm darks only. Pure `#000000` looks cheap and makes photos look flat.

| Role | Hex | Use |
|---|---|---|
| Background | `#0F0E0D` | Page (warm near-black) |
| Surface | `#171615` | Section fills |
| Surface raised | `#201E1C` | Cards, sheets, menus |
| Hairline | `#2E2B28` | Dividers, borders (1px) |
| Text primary | `#EDE8E0` | Headlines, body (warm ivory, never pure white) |
| Text muted | `#A39C92` | Secondary copy |
| Text subtle | `#6E6862` | Labels, captions |
| Stone (from logo mark) | `#77716B` | Logo mark, icons, motif line |
| Accent (one only) | `#C9B48A` (muted champagne) | Max ~3 touches per screen: active state, one CTA hairline, key numbers |

Optional secondary accent if green is kept: `#2F5A4A` deep forest, small doses only.

Rule: 90% dark neutrals, 9% ivory text, 1% accent.

---

## 3. Logo on dark

- Wordmark "SHOPNO BILASH" in ivory `#EDE8E0`, not pure white.
- Building mark in stone grey `#77716B` (same as the original logo's grey): keeps the
  logo's two-tone character on dark.
- "P R O P E R T I E S" in ivory or muted `#A39C92`.
- Files to start from: `docs/brand/SB_Logo_White.svg`, `SB_Icon_White.svg`.
- Header: icon mark + wordmark on one line on mobile; full stacked logo on desktop
  hero only.

---

## 4. Typography

- **Headlines:** bold geometric grotesk that echoes the logo (candidates: Manrope
  ExtraBold, Clash Display, Satoshi Bold, Neue Montreal). Large, tight leading
  (0.95–1.05), slight negative tracking.
- **Eyebrows / labels:** small UPPERCASE with wide letter-spacing (0.3–0.4em), exactly
  like "P R O P E R T I E S" in the logo. This is the brand signature.
- **Body:** Inter / Noto Sans Bengali, 16–17px, ivory at 85% opacity, generous line
  height (1.6).
- The current soft serif italic ("call *home*") is dropped, or kept for one word per
  page at most.

---

## 5. Signature motif — "the path"

The curved white line inside the logo's building mark (a road / path) becomes the
site's visual thread:
- Hero intro: the line draws itself, then the logo completes.
- Section dividers: a thin stone-grey line that bends once, the same curve.
- Progress indicators, hover underlines, scroll indicator: the same line.

---

## 6. Photography (most important)

Dark theme only works with the right photos.
- **Blue hour / dusk exteriors:** deep blue sky, building in shadow, windows glowing
  warm amber. This is the hero image style.
- **Interiors at night:** warm lamps, wood, stone, deep shadows.
- **Details:** brick jali patterns, light and shadow on concrete, hands on a door handle.
- No bright midday stock photos, no smiling-family stock, no HDR.
- Photos sit edge-to-edge, large, with lots of dark space around text.

---

## 7. Layout and motion

- Desktop: wide margins, 12-column grid, one idea per screen, big images.
- Mobile: full-bleed images, big headline, one CTA, bottom nav as a slim dark pill
  (`#201E1C`, hairline border), active item in ivory, no bright green slab.
- Cards: no heavy shadows (shadows don't read on dark). Use `#201E1C` surface + 1px
  hairline + 4–8px radius.
- Buttons: primary = ivory fill with dark text; secondary = 1px ivory hairline outline.
- Motion: slow (600–900ms), ease-out. Images scale 1.08 → 1.0 on reveal; text rises
  12px and fades in. Nothing bounces, nothing spins.
- Homepage: remove the icon tile grid and numbered service cards; replace with a
  single statement, one featured project, a horizontal project strip, then trust
  (numbers, handover record), then contact.

---

## 8. What stays light

Admin panel, owner portal, forms-heavy pages and printable statements/letterheads stay
on the current light theme. Dark is for the public, brand-facing site.

---

## 9. Implementation note

`src/app/globals.css` already has `[data-theme="dark"]` token overrides, so most of the
switch is new token values + forcing dark on the public layout. Expect a cleanup pass
for components with hard-coded light colors, image overlays, and the logo variants.
