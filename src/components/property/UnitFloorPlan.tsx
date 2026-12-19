"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Maximize2, X } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { BlueprintImage } from "@/components/plan/BlueprintImage";
import { RoomPicker, RoomStage } from "@/components/plan/RoomPlan";
import { ZoomPan } from "@/components/plan/ZoomPan";
import { pressableRooms, unitPlanView } from "@/lib/planRooms";
import type { Unit } from "@/content/units";

export function UnitFloorPlan({ unit }: { unit: Unit }) {
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!expanded || !dialog.current) return;
    const viewer = dialog.current;
    viewer.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      viewer.close();
      document.body.style.overflow = overflow;
    };
  }, [expanded]);

  const image = unit.floorPlan;
  if (!image) return null;
  const { plan, frame } = unitPlanView(unit.floorPlanRooms, unit.floorPlanFlat);
  const drawing = plan ? (
    <div className="grid size-full place-items-center p-5 [container-type:size]">
      <RoomStage tone="monochrome" src={image.src} alt={image.alt} plan={plan} frame={frame} fit preferOriginal
        selectedIds={selected} onSelect={setSelected} />
    </div>
  ) : <BlueprintImage mono src={image.src} alt={image.alt} preferOriginal className="size-full object-contain p-5" />;
  const picker = plan && pressableRooms(plan.rooms).length > 0 && (
    <aside className="overflow-y-auto border-l border-border bg-surface">
      <RoomPicker compact plan={plan} selectedIds={selected} onSelect={setSelected} />
    </aside>
  );
  const grid = picker ? "grid grid-cols-[minmax(0,1fr)_19rem]" : "grid";
  return (
    <Container className="py-10">
      <header className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm text-fg-muted">{unit.name}</p>
          <h2 className="font-serif-display text-5xl text-accent">Property floor plan</h2>
        </div>
        <div className="flex items-center gap-5">
          {unit.floorPlanFile && <a href={unit.floorPlanFile} download className="inline-flex items-center gap-2"><Download size={16} />Download plan</a>}
          <button type="button" onClick={() => setExpanded(true)} className="inline-flex items-center gap-2 rounded-full border border-border-strong px-4 py-2 hover:bg-surface"><Maximize2 size={16} />Enlarge</button>
        </div>
      </header>
      <div data-scroll-focus className={`${grid} h-[clamp(28rem,64svh,46rem)] overflow-hidden rounded-2xl border border-border bg-black`}>
        <ZoomPan label={image.alt} lowCost className="min-h-0 min-w-0">{drawing}</ZoomPan>
        {picker}
      </div>
      {expanded && (
        <dialog ref={dialog} onCancel={() => setExpanded(false)} aria-label={`Floor plan for ${unit.name}`} data-lenis-prevent
          className="fixed inset-0 m-auto h-[94dvh] w-[96vw] max-h-none max-w-none flex-col overflow-hidden rounded-2xl bg-black text-accent backdrop:bg-black/45 open:flex">
          <header className="flex items-center justify-between border-b border-border px-6 py-3">
            <h2 className="font-serif-display text-3xl">{unit.name} · Floor plan</h2>
            <button type="button" aria-label="Close floor plan" autoFocus onClick={() => setExpanded(false)} className="grid size-11 place-items-center rounded-full border border-border"><X size={19} /></button>
          </header>
          <div className={`${grid} min-h-0 flex-1`}>
            <ZoomPan label={image.alt} lowCost className="min-h-0 min-w-0">{drawing}</ZoomPan>
            {picker}
          </div>
        </dialog>
      )}
    </Container>
  );
}
