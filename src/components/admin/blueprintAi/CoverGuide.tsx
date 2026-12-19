"use client";

import { useState } from "react";
import { Check, Copy, ImageIcon } from "lucide-react";

/**
 * The SBP "house cover" prompts. The 4:5 cover is made first, from the real
 * building photo or render, with a fixed recipe (camera, light, sky, street,
 * grade) so every project sits in one series. Every other placement is then
 * made FROM that approved cover — same building, same scene, only the canvas
 * shape changes — so no page has to crop or enlarge the 4:5 file.
 */
export const COVER_VIEWS = {
  cover: {
    label: "Cover",
    where: "Projects list card (phone + computer)",
    ratio: [4, 5],
    px: "2400 × 3000",
    framing: `- Building centred left to right; the whole building visible from footpath to roof.
- Top of the roof 8–10% below the top edge. Footpath line at 88–92% of the frame height. Building fills 55–70% of the frame width; on a wide building, show more sky rather than cropping it.
- Keep the top-left and top-right corners as clean sky (the website places labels there).`,
  },
  phoneHero: {
    label: "Phone hero",
    where: "Project page on phones, full screen behind the title",
    ratio: [9, 19.5],
    px: "1440 × 3120",
    framing: `- Tall full-screen phone frame. The whole building visible, centred, inside the central 65% of the width (phones of other shapes crop the sides).
- Top 12% is calm sky only (logo and menu sit there). Top of the roof 13–16% below the top edge.
- Footpath line at about 80% of the height; below it, the clean road fills the bottom (the project name is written over the lower part).
- Extend the scene upward with more of the same sky and tree canopy, and downward with more of the same road. Never stretch the building to fill the height.`,
  },
  desktop: {
    label: "Computer",
    where: "Project page on computers, the big photo beside the title",
    ratio: [4, 3],
    px: "3200 × 2400",
    framing: `- Landscape frame. The whole building visible and centred, roof 7–9% below the top edge, footpath line at 88–90% of the height.
- Extend the scene sideways with more of the same trees, neighbouring buildings and street. The building keeps exactly the same size relative to its surroundings as in Image 1.`,
  },
  wide: {
    label: "Design banner",
    where: "\"The Design\" section on phones, a wide strip",
    ratio: [21, 9],
    px: "3360 × 1440",
    framing: `- Very wide strip showing the full building small in its street, centred, with the roof about 8% below the top edge and the footpath at about 90% of the height.
- Fill the width by extending the same street, footpath, boundary walls, trees and soft neighbouring buildings to both sides. Never crop the building and never enlarge it beyond what fits the height.`,
  },
} as const satisfies Record<string, { label: string; where: string; ratio: [number, number]; px: string; framing: string }>;
export type CoverView = keyof typeof COVER_VIEWS;

const SOURCES = {
  photo: {
    label: "Finished building photo",
    line: "Image 1 is a real photograph of the completed building. Keep the facade true to that photograph: cleaning up, relighting and re-framing are allowed, redesigning is not.",
  },
  render: {
    label: "Architect's 3D render",
    line: "Image 1 is the approved architectural render of the building. Keep the building exactly as rendered; rebuild only the sky, light, street and planting to this recipe.",
  },
} as const;
type Source = keyof typeof SOURCES;

const RECIPE = `LIGHT AND SKY
- Late-morning sun (about 10:30 am) from the upper left; soft, crisp shadows falling to the right.
- Clear soft-blue sky, deeper blue (#6F98C8) at the top fading to pale haze (#C9DBE9) at the horizon; at most a few thin, wispy clouds. No sun, no flare.

SURROUNDINGS
- No clutter: overhead wires and poles, banners, posters, rickshaws, rubbish, scaffolding, construction material, people close to the camera, shop signboards on neighbouring buildings.
- Mature green trees frame the building from one or both sides or top corners, never covering more than 15% of the facade.
- Neighbouring buildings stay soft, muted and off-white/grey, with lower contrast than the project.
- Bottom of the frame: clean dark-grey asphalt road, light-grey footpath, the building's own boundary wall and gate, a few small shrubs.
- Optional: one or two parked modern cars in white, silver or black at the edge of the frame, partly cropped. No people in focus.

COLOUR AND FINISH
- Photorealistic architectural visualisation, premium Dhaka developer brochure quality.
- Neutral-warm white balance (about 5500 K), natural greens, true material colours, gentle contrast, open shadows.
- Sharp facade detail; glass reflects the sky and trees realistically.
- No HDR halos, no oversaturation, no golden hour or sunset, no night, no fog, no lens flare, no vignette.

NEVER ADD
Text, logos, watermarks, borders, rounded corners, frames, collages, UI elements, posing people, birds, drones.`;

const SAME_BUILDING_MUST = `MUST — THE BUILDING IS IDENTICAL, NOT ONE POINT DIFFERENT
This is not a new design. It is the same building, in the same scene, photographed by the same camera at the same moment. Every floor, balcony, planter, plant, window, frame, louvre, material, colour, rooftop element, gate, wall and entrance must match Image 1 exactly: same count, same position, same proportion, same colour. Same light direction, same shadows, same sky tone, same grade.
Change ONLY the canvas shape: extend the scene outward (more sky, more street, more trees, more neighbouring buildings) or crop empty surroundings. Do not regenerate, redraw, restyle, move, resize, straighten or "improve" the building. Never stretch or squeeze anything to fit.
Before answering, compare your image with Image 1 side by side. If any detail of the building differs, it is wrong: redo it.`;

export function buildCoverPrompt(view: CoverView, source: Source = "photo") {
  const v = COVER_VIEWS[view];
  const size = `${v.ratio[0]}:${v.ratio[1]}, ${v.px} px`;
  const output = `OUTPUT
One image only: ${size}, edge to edge, no border. If your tool cannot make exactly this size, make the closest ${v.ratio[0] >= v.ratio[1] ? "landscape" : "portrait"} size and keep everything described under FRAMING inside the centre, so it can be cropped to ${v.ratio[0]}:${v.ratio[1]} without cutting the building.`;

  if (view === "cover") {
    return `ROLE
You are the architectural visualisation retoucher for Shopno Bilash Properties. Produce ONE cover image for our Projects collection. All our covers must look like they came from the same photo shoot: same camera, same light, same sky, same street. Only the building changes.

INPUTS
${SOURCES[source].line}
Image 2 (if attached) is an approved Shopno Bilash cover. Copy only its light, sky, colour grade, framing and street treatment. Never copy its building, cars, trees or signage.

MUST — THE BUILDING DOES NOT CHANGE
Keep exactly: number of floors, height-to-width proportion, roofline and rooftop elements, balcony positions and depths, window grid and frames, facade materials and colours, planters, signage text, boundary wall, gate and entrance. Do not add, remove or redesign any architectural element. If the roof, the ground floor or a side of the building is cut off or hidden in Image 1, do not invent it: stop and ask for a wider photo.

CAMERA
Straight-on front view from across the street, eye height about 1.6 m, tilt-shift look: every vertical line perfectly vertical, no keystone, no fisheye.

FRAMING (${v.where}, ${size})
${v.framing}

${RECIPE}

${output}`;
  }

  return `ROLE
You are the architectural visualisation retoucher for Shopno Bilash Properties. Make a ${size} version of our approved project cover for one place on our website: ${v.where}.

INPUT
Image 1 is the approved 4:5 cover of this project. It is the master: the only source for the building and the scene.

${SAME_BUILDING_MUST}

CAMERA
Exactly the camera of Image 1: straight-on front view, same eye height, same lens look, every vertical line perfectly vertical.

FRAMING (${v.where}, ${size})
${v.framing}

STYLE (already in Image 1; anything you extend must continue it seamlessly)
${RECIPE}

${output}`;
}

function useCopy(text: string) {
  const [state, setState] = useState<"" | "ok" | "fail">("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("ok");
      setTimeout(() => setState(""), 2500);
    } catch {
      setState("fail");
    }
  }
  return [state, copy, () => setState("")] as const;
}

/** Small "Copy prompt" button placed next to one placement's upload field. */
export function CopyViewPrompt({ view }: { view: CoverView }) {
  const [state, copy] = useCopy(buildCoverPrompt(view));
  return (
    <button type="button" onClick={copy}
      className="border-border hover:bg-surface inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold">
      {state === "ok" ? <Check aria-hidden size={14} /> : <Copy aria-hidden size={14} />}
      {state === "ok" ? "Copied" : state === "fail" ? "Copy blocked: open the guide above" : `Copy ${COVER_VIEWS[view].ratio.join(":")} prompt`}
    </button>
  );
}

export function CoverGuideButton() {
  return (
    <details className="border-border group min-w-0 overflow-hidden rounded-xl border">
      <summary className="hover:bg-surface flex cursor-pointer list-none items-center gap-3 px-4 py-3">
        <span className="bg-fg text-bg grid size-8 shrink-0 place-items-center rounded-full"><ImageIcon aria-hidden className="size-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Make the photos with AI</span>
          <span className="text-fg-muted block text-xs">One prompt per screen size, so every project matches and nothing is stretched</span>
        </span>
        <span className="text-fg-muted text-xs group-open:hidden">Open</span>
        <span className="text-fg-muted hidden text-xs group-open:inline">Close</span>
      </summary>
      <CoverGuide />
    </details>
  );
}

export function CoverGuide() {
  const [view, setView] = useState<CoverView>("cover");
  const [source, setSource] = useState<Source>("photo");
  const prompt = buildCoverPrompt(view, source);
  const [copied, copy, reset] = useCopy(prompt);
  const v = COVER_VIEWS[view];

  const steps = [
    ["Make the cover first", "Real building photo (or render) as Image 1 + the Cover prompt. Check floors, balconies and windows against the real building."],
    ["Then the other sizes", "Optional. New chat, attach the approved cover as Image 1, use that size's prompt. The building must stay identical."],
    ["Upload each one", "Each goes in its own field below. Any size left empty uses the cover (or the first gallery photo for the Design banner)."],
  ] as const;

  return (
    <section className="flex min-w-0 flex-col gap-6 bg-[#0e0e0d] p-5 text-sm leading-relaxed text-[#f6f0e6] sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-5">
        <div>
          <p className="text-[11px] tracking-[0.22em] text-stone-400 uppercase">Shopno Bilash · House photos</p>
          <h2 className="mt-2 font-serif text-2xl font-normal tracking-tight sm:text-3xl">One look for every project</h2>
        </div>
        <p className="text-xs tracking-wider text-stone-400 uppercase">{v.ratio.join(":")} · {v.px} px</p>
      </header>

      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3 sm:flex-col">
            <span className="grid size-7 shrink-0 place-items-center rounded-full border border-white/25 text-xs">{i + 1}</span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="text-stone-400">{body}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Where the image shows">
        {(Object.keys(COVER_VIEWS) as CoverView[]).map((key) => {
          const item = COVER_VIEWS[key];
          return (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => { setView(key); reset(); }}
              className="flex items-center gap-3 rounded-lg border border-white/10 p-3 text-left transition-colors aria-pressed:border-[#f6f0e6] aria-pressed:bg-white/5">
              <span className="grid h-10 w-10 shrink-0 place-items-center">
                <span className="block rounded-[2px] border border-current opacity-70"
                  style={item.ratio[0] >= item.ratio[1] ? { width: 40, height: (40 * item.ratio[1]) / item.ratio[0] } : { height: 40, width: (40 * item.ratio[0]) / item.ratio[1] }} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold">{item.label}</span>
                <span className="block text-[11px] text-stone-400">{item.ratio.join(":")}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="-mt-3 text-xs text-stone-400">Shows on: {v.where}.</p>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {view === "cover" ? (
            <div className="inline-flex rounded-full border border-white/15 p-1" role="group" aria-label="What is Image 1">
              {(Object.keys(SOURCES) as Source[]).map((key) => (
                <button key={key} type="button" aria-pressed={source === key}
                  onClick={() => { setSource(key); reset(); }}
                  className="rounded-full px-4 py-1.5 text-xs font-medium text-stone-300 transition-colors aria-pressed:bg-[#f6f0e6] aria-pressed:text-black">
                  {SOURCES[key].label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-300">Image 1 = the approved cover of this project</p>
          )}
          <button type="button" onClick={copy}
            className="inline-flex items-center gap-2 rounded-full bg-[#f6f0e6] px-5 py-2.5 font-semibold text-black transition-colors hover:bg-white">
            {copied === "ok" ? <Check aria-hidden size={16} /> : <Copy aria-hidden size={16} />}
            {copied === "ok" ? "Copied" : "Copy prompt"}
          </button>
        </div>
        <textarea readOnly aria-label={`${v.label} prompt`} value={prompt} onFocus={(e) => e.target.select()}
          className="h-64 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-stone-300" />
        <p role="status" className="text-xs text-stone-400">
          {copied === "fail" ? "Copy was blocked. Click inside the box, press Ctrl+A, then Ctrl+C." : "Under construction? Use the architect's render instead of a site photo, and keep the original files."}
        </p>
      </div>
    </section>
  );
}
