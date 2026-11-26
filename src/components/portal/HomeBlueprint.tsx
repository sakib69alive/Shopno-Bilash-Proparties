"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronDown, ChevronRight, Compass, Maximize2, RotateCw, X } from "lucide-react";
import { BottomSheet } from "@/components/mobile/BottomSheet";
import { cn } from "@/lib/utils";
import { useHomeFlat } from "@/components/portal/HomeFlatSelection";
import { BLUEPRINT_GRID_STYLE, BLUEPRINT_LIGHT_LINE_STYLE, BLUEPRINT_LIGHT_STYLE } from "@/components/portal/BlueprintPaper";
import { RoomPicker, RoomStage } from "@/components/plan/RoomPlan";
import { MONOCHROME_PLAN_FILTER, type PortalPlanLook } from "@/lib/portalPlanLook";
import { doorsOf } from "@/lib/planRooms";
import { ZoomPan } from "@/components/plan/ZoomPan";
import type { PlanHighlight } from "@/lib/unitPlan";

export interface HomeBlueprintUnit {
  id: string;
  unitNumber: string;
  projectName: string;
  layoutImage?: string;
  /** Set when the plan is the whole floor: the owner's flat is lit up and the others dimmed. */
  highlight?: PlanHighlight;
  bedrooms: number;
  bathrooms: number;
  balconies: number;
  sizeSqft: number;
  facing?: string;
}

function Facts({ unit, className }: { unit: HomeBlueprintUnit; className?: string }) {
  const facts = [
    { label: "Beds", value: String(unit.bedrooms) },
    { label: "Baths", value: String(unit.bathrooms) },
    { label: "Balconies", value: String(unit.balconies) },
    { label: "Size sqft", value: unit.sizeSqft.toLocaleString("en-US") },
  ];
  return (
    <dl className={className}>
      {facts.map((f) => (
        <div key={f.label} className="border-border border-b pb-2.5 last:border-b-0 last:pb-0">
          <dt className="text-fg-muted text-[0.75rem] font-medium leading-tight">{f.label}</dt>
          <dd className="font-display text-fg mt-1 text-[1.75rem] leading-none font-medium tracking-tight tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const DOTS_TEXTURE = {
  backgroundImage:
    "radial-gradient(circle, var(--color-border-strong) 1px, transparent 1px), radial-gradient(ellipse 80% 50% at 50% 0%, color-mix(in srgb, var(--color-accent) 7%, transparent), transparent 70%)",
  backgroundSize: "28px 28px, 100% 100%",
};

const MONOCHROME_VIEWER_STYLE = {
  backgroundColor: "#000",
  "--color-bg": "#000",
  "--color-surface": "#000",
  "--color-surface-raised": "#111",
  "--color-fg": "#fff",
  "--color-fg-muted": "#c4c4c4",
  "--color-fg-subtle": "#aaa",
  "--color-border": "#414141",
  "--color-border-strong": "#686868",
  "--color-accent": "#fff",
  "--color-accent-strong": "#ddd",
  "--color-accent-soft": "#222",
  "--color-accent-foreground": "#000",
} as CSSProperties;

const PAPER = "bg-[#f3efe5]";
const TURN_KEY = "sb-plan-turn-v1";

/**
 * Phone-only first screen of the owner portal home: the owner's own flat —
 * its number, the key figures down the left and the blueprint beside it,
 * running off the right edge of the screen. Tap the blueprint and it opens
 * full screen (swipe sideways to pan across the whole plan; with several
 * flats, swipe between flats). Only real data is shown; a flat with no
 * uploaded plan still gets its numbers and a note instead of a blank.
 */
/**
 * How far the flat is turned on the phone. The admin's own turn wins; otherwise a flat drawn wide (landscape) is turned a quarter so it
 * stands upright in the tall card and fills it, instead of floating small in the middle with empty space above and below.
 */
function homeTurn(h: PlanHighlight): number | undefined {
  const area = h.mine[0];
  if (!area) return undefined;
  if (area.turn !== undefined && area.turn !== 0) return area.turn;
  const xs = area.points.map((p) => p[0]);
  const ys = area.points.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs);
  const hgt = Math.max(...ys) - Math.min(...ys);
  if (hgt <= 0) return undefined;
  return (w * h.aspect) / hgt > 1.25 ? 90 : undefined;
}

export function HomeBlueprint({ units, firstName, className, look = "cream" }: { units: HomeBlueprintUnit[]; firstName?: string; className?: string; look?: PortalPlanLook }) {
  const dark = look !== "cream";
  const monochrome = look === "monochrome";
  const plainSheetStyle = monochrome ? { backgroundColor: "#000" } : dark ? BLUEPRINT_LIGHT_STYLE : undefined;
  const sheetStyle = look === "grid" ? BLUEPRINT_GRID_STYLE : plainSheetStyle;
  const lineStyle = monochrome ? { filter: MONOCHROME_PLAN_FILTER } : dark ? BLUEPRINT_LIGHT_LINE_STYLE : undefined;
  const roomTone = monochrome ? "monochrome" : dark ? "blue" : "paper";
  const [open, setOpen] = useState(false);
  // The full-screen viewer (every flat's plan, drawn at full size) is only built while it is open — keeping all of them alive behind the Home screen made the phone laggy.
  const [viewerMounted, setViewerMounted] = useState(false);
  useEffect(() => {
    if (open) return;
    const t = window.setTimeout(() => setViewerMounted(false), 400);
    return () => window.clearTimeout(t);
  }, [open]);
  // How far the owner has turned each flat's plan (extra quarter turns), remembered on this phone.
  const [userTurn, setUserTurn] = useState<Record<string, number>>({});
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TURN_KEY);
      if (saved) setUserTurn(JSON.parse(saved) as Record<string, number>);
    } catch {
      /* no saved turns — start straight */
    }
  }, []);
  function rotate(unitId: string) {
    setUserTurn((prev) => {
      const next = { ...prev, [unitId]: (((prev[unitId] ?? 0) + 90) % 360) };
      try {
        window.localStorage.setItem(TURN_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked — the turn just is not remembered */
      }
      return next;
    });
  }
  const turnOf = (u: HomeBlueprintUnit): number | undefined => {
    if (!u.highlight) return undefined;
    const total = (homeTurn(u.highlight) ?? 0) + (userTurn[u.id] ?? 0);
    return total === 0 ? undefined : total;
  };
  // Rooms pressed in the full-screen view, per residence (the Home card itself has no room buttons).
  const [roomSel, setRoomSel] = useState<Record<string, string[]>>({});
  const { selectedId, select } = useHomeFlat();
  const selectedIndex = Math.max(0, units.findIndex((u) => u.id === selectedId));
  const [page, setPage] = useState(selectedIndex);
  const pagerRef = useRef<HTMLDivElement>(null);

  // Several flats: swipe the plan sideways to move between them, or tap the flat number to pick from a list.
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dir, setDir] = useState(1);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  function go(delta: number) {
    const n = units.length;
    if (n < 2) return;
    setDir(delta);
    select(units[(selectedIndex + delta + n) % n].id);
  }

  // Opening the full-screen viewer starts on the flat chosen at the top.
  useEffect(() => {
    if (!open) return;
    const el = pagerRef.current;
    if (el) el.scrollTo({ left: selectedIndex * el.clientWidth });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (units.length === 0) return null;
  const first = units[selectedIndex] ?? units[0];
  const viewerUnit = units[page] ?? first;

  function onScroll() {
    const el = pagerRef.current;
    if (!el) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    setPage((c) => (c === next ? c : next));
    if (units[next]) select(units[next].id);
  }

  return (
    <>
      <section className={cn("flex min-h-0 flex-col lg:hidden", className)}>
        <div className="flex min-h-0 flex-1 gap-4">
          {/* Left column: who, which flat, and its numbers. The plan beside it rises all the way to the top of the screen. */}
          <div key={first.id} style={{ "--swap-from": `${dir * -16}px` } as React.CSSProperties} className="flat-swap flex w-[7.25rem] shrink-0 flex-col justify-between gap-6">
            <div>
              {firstName && (
                <>
                  <p className="text-accent text-[0.625rem] font-semibold tracking-[0.22em] uppercase">Welcome back</p>
                  <p className="font-serif-display text-fg mt-1 text-[2rem] leading-none break-words">{firstName}</p>
                </>
              )}
              <p className={cn("text-accent text-[0.5625rem] font-semibold tracking-[0.12em] whitespace-nowrap uppercase", firstName && "mt-6")}>
                {units.length > 1 ? `Residence ${selectedIndex + 1} of ${units.length}` : "Your residence"}
              </p>
              {units.length > 1 ? (
                <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" aria-label={`Unit ${first.unitNumber}. Choose another residence`} className="group mt-1 flex items-center gap-1.5 text-left">
                  <span className="font-serif-display text-fg text-[2rem] leading-none">{first.unitNumber}</span>
                  <span className="border-border bg-surface text-accent flex size-6 items-center justify-center rounded-full border transition-transform group-active:scale-90">
                    <ChevronDown aria-hidden className="size-3.5" />
                  </span>
                </button>
              ) : (
                <p className="font-serif-display text-fg mt-1 text-[2rem] leading-none">{first.unitNumber}</p>
              )}
            </div>
            <div>
              <Facts unit={first} className="flex flex-col gap-3" />
              <p className="text-fg-muted mt-5 inline-flex items-start gap-1.5 text-xs leading-snug">
                <Compass aria-hidden className="text-accent mt-0.5 size-3.5 shrink-0" />
                {first.projectName}
              </p>
            </div>
          </div>

          {/* The plan runs off the right edge of the screen (the page gutter is cancelled on this side); tap for full screen. */}
          <button
            type="button"
            style={sheetStyle}
            onClick={() => {
              if (swiped.current) {
                swiped.current = false;
                return;
              }
              setPage(selectedIndex);
              setViewerMounted(true);
              setOpen(true);
            }}
            onTouchStart={(e) => {
              touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
              swiped.current = false;
            }}
            onTouchEnd={(e) => {
              const start = touchStart.current;
              touchStart.current = null;
              if (!start) return;
              const dx = e.changedTouches[0].clientX - start.x;
              const dy = e.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                swiped.current = true;
                go(dx < 0 ? 1 : -1);
              }
            }}
            aria-label={`Open the blueprint of unit ${first.unitNumber} full screen`}
            className={cn(
              "relative isolate -mr-[var(--gutter)] min-h-[26rem] min-w-0 flex-1 overflow-hidden rounded-l-[2rem] transition-transform duration-150 active:scale-[0.99]",
              monochrome ? "shadow-[0_8px_22px_-12px_#000]" : dark ? "shadow-[0_8px_22px_-12px_#123f7b]" : PAPER,
            )}
          >
            <div key={first.id} style={{ "--swap-from": `${dir * 36}px` } as React.CSSProperties} className="flat-swap absolute inset-0 will-change-transform">
            {first.layoutImage && first.highlight ? (
              // The flat on its own — cut out of the whole-floor drawing — with the same room animation as everywhere else.
              /* 2 grid squares (12px each) of empty sheet all round the plan on the card — nothing sits in that margin. The plan runs a quarter off the right edge on purpose: a teaser that invites a tap. */
              <div className="absolute inset-0 flex items-center justify-start p-6 [container-type:size]">
                <RoomStage
                  src={first.layoutImage}
                  alt={`Floor plan of unit ${first.unitNumber}`}
                  plan={{ aspect: first.highlight.aspect, rooms: doorsOf(first.highlight.rooms).filter((d) => d.type === "maindoor") }}
                  frame={first.highlight.mine[0]?.points}
                  view={first.highlight.view}
                  cardView={first.highlight.homeView}
                  turn={turnOf(first)}
                  peek={0.75}
                  selectedIds={[]}
                  onSelect={() => {}}
                  tone={roomTone}
                  veilColor={dark ? undefined : "#f3efe5"}
                  interactive={false}
                />
              </div>
            ) : first.layoutImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- plain img: it is deliberately wider than the panel, so only part of the plan shows
              <img src={first.layoutImage} alt={`Floor plan of unit ${first.unitNumber}`} draggable={false} style={lineStyle} className={cn("absolute inset-y-0 left-0 h-full w-[170%] max-w-none object-contain p-4 select-none", dark && "mix-blend-screen")} />
            ) : (
              <span className={cn("flex h-full items-center justify-center px-8 text-center text-sm", monochrome ? "text-white/80" : dark ? "text-[#cfe0f5]/80" : "text-[#6b6660]")}>
                Your floor plan will appear here once it is uploaded.
              </span>
            )}
            </div>
            {units.length > 1 && (
              <span aria-hidden className="absolute top-4 left-5 flex items-center gap-1.5">
                {units.map((u) => (
                  <span key={u.id} className={cn("h-1 rounded-full transition-all duration-300", u.id === first.id ? "w-5" : "w-1.5", dark ? (u.id === first.id ? "bg-white" : "bg-white/40") : u.id === first.id ? "bg-fg" : "bg-fg/25")} />
                ))}
              </span>
            )}
            <span aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-l-[inherit] border border-r-0", dark ? "border-white/15" : "border-border")} />
            <span className={cn("absolute bottom-4 left-4 flex items-center gap-2 rounded-full border py-2.5 pr-3.5 pl-3 text-xs font-semibold whitespace-nowrap text-white shadow-sm", monochrome ? "border-white/40 bg-black/90" : dark ? "border-white/30 bg-[#102d52]/85" : "border-white/15 bg-[#1f3d33]")}>
              <Maximize2 aria-hidden className="size-3.5" />
              View full plan
            </span>
          </button>
        </div>
      </section>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Your residences"
        className="lg:hidden"
        panelClassName="mx-auto max-w-xl"
        header={(titleId) => (
          <div className="flex items-start justify-between pt-3 pb-4">
            <div>
              <h2 id={titleId} className="font-serif-display text-fg text-[2.25rem] leading-none">
                Your residences
              </h2>
              <p className="text-fg-muted mt-2 text-[0.9375rem]">
                {units.length} {units.length === 1 ? "residence" : "residences"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              aria-label="Close"
              className="border-border-strong text-fg active:bg-surface flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
        )}
      >
        <ul className="pt-1">
          {units.map((u, i) => {
            const active = u.id === first.id;
            return (
              <li key={u.id} className={cn(!active && "border-border border-b last:border-b-0")}>
                <button
                  type="button"
                  onClick={() => {
                    setDir(i >= selectedIndex ? 1 : -1);
                    select(u.id);
                    setSheetOpen(false);
                  }}
                  aria-current={active}
                  className={cn(
                    "focus-visible:outline-accent flex min-h-[5.25rem] w-full items-center gap-4 px-5 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                    active ? "bg-accent text-accent-foreground rounded-[1.75rem]" : "active:bg-surface rounded-[1.75rem]",
                  )}
                >
                  <span className={cn("font-serif-display w-[4.5rem] shrink-0 break-all text-[1.875rem] leading-none", active ? "text-accent-foreground" : "text-accent")}>
                    {u.unitNumber}
                  </span>
                  <span aria-hidden className={cn("h-11 w-px shrink-0", active ? "bg-white/30" : "bg-border-strong")} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("font-serif-display block break-words text-[1.25rem] leading-tight", !active && "text-fg")}>{u.projectName}</span>
                    <span className={cn("mt-1 block text-[0.9375rem] leading-snug tabular-nums", active ? "text-white/80" : "text-fg-muted")}>
                      {u.bedrooms} {u.bedrooms === 1 ? "bed" : "beds"} · {u.sizeSqft.toLocaleString("en-US")} sq ft
                    </span>
                  </span>
                  {active ? (
                    <span aria-hidden className="bg-bg text-accent flex size-11 shrink-0 items-center justify-center rounded-full">
                      <Check className="size-5" />
                    </span>
                  ) : (
                    <ChevronRight aria-hidden className="text-fg-muted size-5 shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </BottomSheet>

      {/* Full-screen viewer. The fixed layer never animates its own transform (Header.tsx documents why); only its opacity fades. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Your home blueprint"
        aria-hidden={!open}
        data-no-swipe
        inert={!open || undefined}
        style={monochrome ? MONOCHROME_VIEWER_STYLE : DOTS_TEXTURE}
        className={cn(
          "bg-surface fixed inset-0 z-[70] flex flex-col pt-[env(safe-area-inset-top)] pb-[calc(1rem+env(safe-area-inset-bottom))] transition-opacity duration-300 ease-[var(--ease-standard)] lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div className={cn("flex items-center justify-between gap-3 px-[var(--gutter)] pt-4", monochrome && "border-b border-border pb-4")}>
          <div>
            <p className="text-label text-fg-subtle uppercase">{viewerUnit.projectName}</p>
            <p className={cn("text-fg text-[1.75rem] leading-none", monochrome ? "mt-1 font-semibold tracking-tight" : "font-serif-display")}>Unit {viewerUnit.unitNumber}</p>
          </div>
          {viewerUnit.sizeSqft > 0 && (
            <p className={cn("ml-auto shrink-0 whitespace-nowrap tabular-nums", monochrome ? "font-semibold text-white" : "text-fg font-serif-display text-[1.375rem]")}>
              {viewerUnit.sizeSqft.toLocaleString("en-US")} <span className="text-xs font-medium text-fg-muted">sq ft</span>
            </p>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="bg-bg border-border text-fg flex size-11 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-90"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div ref={pagerRef} onScroll={onScroll} className="no-scrollbar mt-4 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto">
          {(viewerMounted || open) && units.map((unit) => (
            <div key={unit.id} className="flex w-full shrink-0 snap-center flex-col px-[var(--gutter)]">
              {/* Full screen: the whole plan, fitted to the screen. Pinch to zoom in on a room. */}
              {/* Keep the drafting grid on the Home card. */}
              <ZoomPan
                label={`Floor plan of unit ${unit.unitNumber}`}
                className="my-1 min-h-0 min-w-0 flex-1 rounded-3xl"
                extraControls={
                  unit.layoutImage ? (
                    <button
                      type="button"
                      aria-label="Rotate the plan"
                      onClick={() => rotate(unit.id)}
                      className="flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-transform active:scale-90"
                    >
                      <RotateCw aria-hidden className="size-4" />
                    </button>
                  ) : null
                }
              >
              <div style={plainSheetStyle} className={cn("relative isolate size-full overflow-hidden", !dark && PAPER)}>
                {unit.layoutImage && unit.highlight ? (
                  <div className={cn("absolute inset-0 flex items-center justify-center [container-type:size]", monochrome ? "p-3 pb-12" : "p-[42px]")}>
                    <RoomStage
                      src={unit.layoutImage}
                      alt={`Floor plan of unit ${unit.unitNumber}`}
                      plan={{ aspect: unit.highlight.aspect, rooms: unit.highlight.rooms ?? [] }}
                      frame={unit.highlight.mine[0]?.points}
                      view={unit.highlight.view}
                      cardView={unit.highlight.homeView}
                      turn={turnOf(unit)}
                      fit
                      selectedIds={roomSel[unit.id] ?? []}
                      onSelect={(ids) => setRoomSel((prev) => ({ ...prev, [unit.id]: ids }))}
                      tone={roomTone}
                      veilColor={dark ? undefined : "#f3efe5"}
                    />
                  </div>
                ) : unit.layoutImage ? (
                  // A plain drawing, fitted to the sheet; a quarter turn swaps its box so it still fits the screen.
                  <div className="absolute inset-0 [container-type:size]">
                    <div
                      className="absolute top-1/2 left-1/2"
                      style={{
                        width: (userTurn[unit.id] ?? 0) % 180 === 90 ? "100cqh" : "100cqw",
                        height: (userTurn[unit.id] ?? 0) % 180 === 90 ? "100cqw" : "100cqh",
                        transform: `translate(-50%, -50%) rotate(${userTurn[unit.id] ?? 0}deg)`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- plain img, fitted to the sheet */}
                      <img src={unit.layoutImage} alt={`Floor plan of unit ${unit.unitNumber}`} draggable={false} style={lineStyle} className={cn("size-full object-contain select-none", monochrome ? "p-3 pb-12" : "p-5", dark && "mix-blend-screen")} />
                    </div>
                  </div>
                ) : (
                  <p className={cn("flex h-full items-center justify-center px-8 text-center text-sm", monochrome ? "text-white/80" : dark ? "text-[#cfe0f5]/80" : "text-[#6b6660]")}>
                    Your floor plan has not been uploaded yet. Please contact us if you need a copy.
                  </p>
                )}
              </div>
              </ZoomPan>
              {unit.highlight?.rooms && unit.highlight.rooms.length > 0 && (
                <RoomPicker
                  plan={{ aspect: unit.highlight.aspect, rooms: unit.highlight.rooms }}
                  selectedIds={roomSel[unit.id] ?? []}
                  onSelect={(ids) => setRoomSel((prev) => ({ ...prev, [unit.id]: ids }))}
                  className="mt-2 shrink-0"
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-col items-center gap-4 px-[var(--gutter)]">
          {units.length > 1 && (
            <div aria-hidden className="flex items-center gap-1.5">
              {units.map((u, i) => (
                <span key={u.id} className={cn("h-1 rounded-full transition-all duration-200", i === page ? "bg-fg w-6" : "bg-border-strong w-1.5")} />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="bg-bg border-border text-fg h-12 w-full rounded-full border text-sm font-semibold transition-transform active:scale-[0.98]"
          >
            Close
          </button>
        </div>
      </div>
    </>
  );
}
