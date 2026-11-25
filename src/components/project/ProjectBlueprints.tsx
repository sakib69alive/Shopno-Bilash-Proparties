"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Maximize2, X } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Lightbox } from "@/components/ui/Lightbox";
import { BlueprintImage } from "@/components/plan/BlueprintImage";
import { Reveal } from "@/components/ui/Reveal";
import { RoomPicker, RoomStage } from "@/components/plan/RoomPlan";
import { ZoomPan } from "@/components/plan/ZoomPan";
import { buildingLevel, pressableRooms } from "@/lib/planRooms";
import { Section } from "@/components/ui/Section";
import { BLUEPRINT_KIND_ORDER, type ProjectBlueprint } from "@/content/projects";
import { cn } from "@/lib/utils";

function ExpandedBlueprint({
  plans, index, selectedIds, onSelect, onNavigate, onClose,
}: {
  plans: (ProjectBlueprint & { rooms?: ProjectBlueprint["planRooms"] })[];
  index: number;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onNavigate: (index: number) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const plan = plans[index];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Expanded building blueprints"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      data-lenis-prevent
      className="fixed inset-0 m-auto h-[calc(100dvh-2rem)] max-h-none w-[calc(100vw-2rem)] max-w-[110rem] overflow-hidden rounded-2xl border border-border bg-[#f8f5ec] text-accent shadow-float backdrop:bg-[#17261e]/40 open:flex open:flex-col"
    >
      <header className="flex items-center justify-between gap-5 border-b border-border px-6 py-3">
        <h2 className="shrink-0 font-serif-display text-3xl">Building blueprints</h2>
        <div role="group" aria-label="Choose a blueprint" className="flex min-w-0 flex-wrap justify-center gap-1.5">
          {plans.map((item, i) => (
            <button key={item.kind} type="button" aria-pressed={index === i} onClick={() => onNavigate(i)}
              className="cursor-pointer rounded-full border border-border px-4 py-2 text-sm font-semibold hover:border-accent aria-pressed:bg-accent aria-pressed:text-white">
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" aria-label="Close blueprint viewer" onClick={onClose} autoFocus
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-white hover:bg-surface">
          <X aria-hidden size={20} />
        </button>
      </header>
      <div className={cn("grid min-h-0 flex-1", plan.rooms && "grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]")}>
        <ZoomPan key={plan.kind} label={plan.label} lowCost className="min-h-0 min-w-0 bg-[#fffdf7]">
          {plan.rooms ? (
            <div className="grid size-full place-items-center p-4 pb-12 [container-type:size]">
              <RoomStage src={plan.image.src} alt={plan.image.alt} plan={plan.rooms} fit preferOriginal lowCost
                selectedIds={selectedIds} onSelect={onSelect} />
            </div>
          ) : (
            <BlueprintImage src={plan.image.src} alt={plan.image.alt} preferOriginal detail className="size-full object-contain p-4 pb-12" />
          )}
        </ZoomPan>
        {plan.rooms && (
          <div className="overflow-y-auto border-l border-border">
            <RoomPicker compact lowCost plan={plan.rooms} selectedIds={selectedIds} onSelect={onSelect} />
          </div>
        )}
      </div>
    </dialog>
  );
}

/**
 * The building's blueprints as one swipeable strip — garage, then floor,
 * then roof (whichever the admin uploaded). Tabs above jump to a slide and
 * follow the swipe; tapping a plan opens it full screen in the shared
 * Lightbox. Renders nothing when no blueprint has been uploaded.
 */
function subscribeDesktop(update: () => void) {
  const query = window.matchMedia("(min-width: 64rem)");
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

export function ProjectBlueprints({ blueprints: all, hidden = false, hideZoom = false, duplex = false }: { blueprints?: ProjectBlueprint[]; hidden?: boolean; hideZoom?: boolean; duplex?: boolean }) {
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia("(min-width: 64rem)").matches, () => false);
  // Admin → Settings → Blueprint AI → Control panel can hide the whole section, one plan, or just the Enlarge button.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const [index, setIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const closeLightbox = useCallback(() => setLightboxIndex(null), [setLightboxIndex]);
  // The room pressed on each plan (by slide), so swiping away and back keeps it.
  const [pickedRoom, setPickedRoom] = useState<Record<number, string[]>>({});

  const ordered = useMemo(() => (hidden ? [] : (all ?? [])
    .filter((b) => !b.hidden && b.image?.src)
    .sort((a, b) => BLUEPRINT_KIND_ORDER.indexOf(a.kind) - BLUEPRINT_KIND_ORDER.indexOf(b.kind))
    .map((blueprint) => {
      const marked = blueprint.planRooms;
      const building = buildingLevel(marked);
      const showRooms = desktop && marked && (duplex || !building) && pressableRooms(marked.rooms).length > 0;
      return { ...blueprint, rooms: showRooms ? marked : building };
    })), [all, hidden, desktop, duplex]);
  if (ordered.length === 0) return null;
  // The project page offers what a building floor has: flats, lift, stairs, lobby (rooms belong to each flat's own page).
  const activeRooms = ordered[index]?.rooms;
  // The two-column layout depends on whether ANY plan has rooms, not the visible one — otherwise the slider would change width
  // mid-swipe (the side panel appearing) and land on the wrong slide.
  const anyRooms = ordered.some((b) => b.rooms);

  function onScroll() {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const el = scrollerRef.current;
      if (el && el.clientWidth > 0) setIndex(Math.round(el.scrollLeft / el.clientWidth));
    });
  }

  function goTo(i: number) {
    const el = scrollerRef.current;
    if (!el) return;
    if (!desktop) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
    setIndex(i);
  }

  return (
    <Section spacing="sm" className="lg:bg-bg lg:py-8!">
      <Container className="lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!">
        <div className="lg:mb-4 lg:flex lg:items-center lg:justify-between lg:gap-5">
        <Reveal className="mb-4 lg:mb-0">
          <p className="text-label text-fg-subtle uppercase lg:hidden">Plans</p>
          <h2 className="font-display mt-1 text-[1.375rem] leading-tight font-bold tracking-tight lg:font-serif-display lg:text-4xl lg:font-normal lg:text-accent">
            Building blueprints
          </h2>
        </Reveal>

        {ordered.length > 1 && (
          <div
            role="tablist"
            aria-label="Blueprints"
            className="bg-surface border-border mb-4 grid gap-1 rounded-full border p-1 lg:mb-0 lg:w-fit lg:min-w-72"
            style={{ gridTemplateColumns: `repeat(${ordered.length}, minmax(0, 1fr))` }}
          >
            {ordered.map((b, i) => (
              <button
                key={b.kind}
                type="button"
                role="tab"
                aria-selected={i === index}
                onClick={() => goTo(i)}
                className={cn(
                  "h-10 min-w-0 truncate rounded-full px-2 text-sm font-semibold transition-colors duration-200",
                  i === index ? "bg-accent text-accent-foreground shadow-sm" : "text-fg-muted",
                )}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}

        </div>
        <div className={cn("lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-surface", anyRooms && activeRooms && "lg:grid lg:grid-cols-[minmax(0,1fr)_20rem]")}>
        <div className="min-w-0 lg:flex">
        {/* `isolate` + `contain: paint` keep the sideways-scrolling slider's layer from ever painting outside this card (over the fixed tab bar). */}
        <div className="border-border bg-surface-raised relative isolate overflow-hidden rounded-[var(--m-radius-hero)] border shadow-sm [contain:paint] lg:flex lg:w-full lg:flex-col lg:rounded-none lg:border-0 lg:bg-[#fffdf7] lg:shadow-none">
          <div
            ref={scrollerRef}
            onScroll={desktop ? undefined : onScroll}
            role="group"
            aria-roledescription="carousel"
            aria-label="Building blueprints"
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain lg:flex-1 lg:[--blueprint-height:clamp(29rem,67svh,46rem)]"
          >
            {ordered.map((b, i) =>
              desktop && i !== index ? null : b.rooms ? (
                // A plan with rooms: pressing a room lifts it; "Enlarge" below still opens the full-screen view.
                <div key={b.kind} className="relative w-full shrink-0 snap-center bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] p-3 [background-size:20px_20px] sm:p-5 lg:grid lg:h-[var(--blueprint-height)] lg:self-center lg:place-items-center lg:bg-none lg:p-3 lg:[container-type:size]">
                  <RoomStage
                    src={b.image.src}
                    alt={b.image.alt}
                    plan={b.rooms}
                    fit={desktop}
                    preferOriginal={desktop}
                    lowCost
                    interactive={i === index}
                    selectedIds={i === index ? pickedRoom[i] ?? [] : []}
                    onSelect={(ids) => setPickedRoom((p) => ({ ...p, [i]: ids }))}
                  />
                </div>
              ) : (
              <button
                key={b.kind}
                type="button"
                disabled={hideZoom}
                onClick={() => setLightboxIndex(i)}
                aria-label={hideZoom ? `${b.label} blueprint` : `Open ${b.label} blueprint full screen`}
                className={cn(
                  "relative block aspect-[5/4] w-full shrink-0 snap-center bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:20px_20px] lg:aspect-auto lg:h-[var(--blueprint-height)] lg:self-center lg:bg-none",
                  hideZoom && "cursor-default",
                )}
              >
                <BlueprintImage
                  src={b.image.src}
                  preferOriginal={desktop}
                  alt={b.image.alt}
                  loading="lazy"
                  className="absolute inset-0 size-full object-contain p-4"
                />
              </button>
              ),
            )}
          </div>
          <div className="border-border flex h-12 items-center justify-between border-t px-4">
            <p className="text-body-sm truncate font-semibold">{ordered[index]?.label}</p>
            {!hideZoom && (
              <button
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="text-accent -mr-2 inline-flex h-11 items-center gap-1.5 px-2 text-sm font-semibold"
              >
                <Maximize2 aria-hidden className="size-4" />
                Enlarge
              </button>
            )}
          </div>
        </div>
        </div>
        {anyRooms && (
          <div>
        {activeRooms && (
          <RoomPicker
            compact={desktop}
            plan={activeRooms}
            selectedIds={pickedRoom[index] ?? []}
            onSelect={(ids) => setPickedRoom((p) => ({ ...p, [index]: ids }))}
            lowCost
            className="mt-5 lg:mt-0"
          />
        )}
          </div>
        )}
        </div>
      </Container>

      {!hideZoom && desktop && lightboxIndex !== null && ordered[lightboxIndex] && (
        <ExpandedBlueprint
          plans={ordered}
          index={lightboxIndex}
          selectedIds={pickedRoom[lightboxIndex] ?? []}
          onSelect={(ids) => setPickedRoom((previous) => ({ ...previous, [lightboxIndex]: ids }))}
          onNavigate={(i) => {
            goTo(i);
            setLightboxIndex(i);
          }}
          onClose={closeLightbox}
        />
      )}
      {!hideZoom && !desktop && <Lightbox
        images={ordered.map((b) => ({ ...b.image, caption: b.label }))}
        index={lightboxIndex}
        onClose={closeLightbox}
        onNavigate={setLightboxIndex}
        label="Building blueprints"
        surface="light"
        blueprintPreview
      />}
    </Section>
  );
}
