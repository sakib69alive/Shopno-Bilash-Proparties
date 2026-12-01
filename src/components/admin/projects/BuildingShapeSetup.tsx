"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Loader2, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { detectBuildingShape, type Detection } from "@/lib/buildingModel/detectShape";
import { pointIn, ringCentroid } from "@/lib/buildingModel/geometry";
import type { B3dData } from "@/lib/buildingModel/types";
import { saveBuildingShapeAction } from "@/features/projects/buildingModelActions";
import { cn } from "@/lib/utils";

type Pt = [number, number];

/**
 * Teaches the 3D view what the building looks like from above. Pick a floor drawing, press "Find the building": it outlines the
 * walls and lists the empty spaces it found inside. Tick the ones that are really open to the sky (a courtyard, a light-well) —
 * a corridor or lobby should stay unticked — then save. One typical floor is enough; every floor that uses it follows.
 */
export function BuildingShapeSetup({ data, onSaved }: { data: B3dData; onSaved: () => void }) {
  const plans = data.plans.filter((p) => p.image);
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const plan = plans.find((p) => p.id === planId);
  const [gap, setGap] = useState(4);
  const [minVoid, setMinVoid] = useState(1.5);
  const [thin, setThin] = useState(16);
  const [north, setNorth] = useState(data.settings.northDeg);
  const [height, setHeight] = useState(data.settings.floorHeightFt);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saving, startSave] = useTransition();
  const [message, setMessage] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const run = useCallback(async () => {
    if (!plan) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const flats = plan.areas.filter((a) => a.kind !== "parking").map((a) => a.points as Pt[]);
      const found = await detectBuildingShape(plan.image, plan.aspect, flats, { gap, minVoidPct: minVoid, thin });
      setDetection(found);
      // Keep what was saved before; otherwise take the detector's suggestions.
      const saved = plan.slab?.voids ?? [];
      const next = new Set<number>();
      for (const c of found.candidates) {
        const centre = ringCentroid(c.ring as Pt[]);
        if (saved.length ? saved.some((v) => pointIn(centre, v as Pt[])) : c.suggested) next.add(c.id);
      }
      setTicked(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read the drawing.");
    } finally {
      setBusy(false);
    }
  }, [plan, gap, minVoid, thin]);

  // Look at the drawing as soon as a plan is chosen.
  useEffect(() => {
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  // Draw the drawing with the outline and candidates over it.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !detection || !plan) return;
    const ctx = canvas.getContext("2d")!;
    const { width, height: h } = detection;
    canvas.width = width;
    canvas.height = h;
    ctx.fillStyle = "#faf7f0";
    ctx.fillRect(0, 0, width, h);
    const ink = document.createElement("canvas");
    ink.width = width;
    ink.height = h;
    ink.getContext("2d")!.putImageData(detection.inkPreview, 0, 0);
    ctx.globalAlpha = 0.55;
    ctx.drawImage(ink, 0, 0);
    ctx.globalAlpha = 1;
    const trace = (ring: Pt[]) => {
      ctx.beginPath();
      ring.forEach(([x, y], i) => (i ? ctx.lineTo(x * width, y * h) : ctx.moveTo(x * width, y * h)));
      ctx.closePath();
    };
    for (const ring of detection.outer) {
      trace(ring as Pt[]);
      ctx.fillStyle = "rgba(31,74,59,0.07)";
      ctx.fill();
      ctx.strokeStyle = "#1f4a3b";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const c of detection.candidates) {
      trace(c.ring as Pt[]);
      const on = ticked.has(c.id);
      ctx.fillStyle = on ? "rgba(214,120,60,0.45)" : "rgba(120,120,120,0.16)";
      ctx.fill();
      ctx.strokeStyle = on ? "#c2571a" : "#9a968b";
      ctx.setLineDash(on ? [] : [4, 3]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [detection, ticked, plan]);

  function toggleAt(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!detection) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const p: Pt = [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
    const hit = detection.candidates.find((c) => pointIn(p, c.ring as Pt[]));
    if (hit) toggle(hit.id);
  }
  const toggle = (id: number) =>
    setTicked((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function save() {
    if (!detection || !plan) return;
    setMessage("");
    setError("");
    const slab = { outer: detection.outer, voids: detection.candidates.filter((c) => ticked.has(c.id)).map((c) => c.ring) };
    startSave(async () => {
      const res = await saveBuildingShapeAction(data.projectId, plan.id, slab, { northDeg: north, floorHeightFt: height });
      if (res.error) setError(res.error);
      else {
        setMessage("Saved. The 3D building now uses this shape.");
        onSaved();
      }
    });
  }

  if (plans.length === 0) return <p className="text-fg-muted text-sm">Upload a whole-floor drawing in the Floor plans tab first.</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="bg-surface-raised border-border flex flex-col gap-3 rounded-2xl border p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select value={planId} onChange={(e) => setPlanId(e.target.value)} aria-label="Floor plan" className="border-border-strong bg-bg rounded-xl border px-3 py-2 text-sm">
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.floors.length ? ` (floors ${p.floors.join(", ")})` : " (typical floor)"}</option>)}
          </select>
          <Button type="button" size="sm" variant="outline" onClick={() => void run()} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ScanSearch className="size-4" aria-hidden />}Find the building again
          </Button>
        </div>
        <div className="border-border relative overflow-hidden rounded-xl border bg-[#faf7f0]">
          <canvas ref={canvasRef} onClick={toggleAt} className="block h-auto w-full cursor-pointer" style={{ aspectRatio: plan ? String(plan.aspect) : undefined }} />
          {busy && <div className="bg-bg/70 absolute inset-0 grid place-items-center text-sm">Reading the drawing…</div>}
        </div>
        <p className="text-fg-muted text-xs">Green line = the outside of the building. Orange = an empty space you marked as open (courtyard / light-well). Grey dashes = empty space left closed (corridor, lobby). Click a shape to switch it.</p>
      </div>

      <div className="bg-surface-raised border-border flex flex-col gap-4 rounded-2xl border p-4">
        <div>
          <h3 className="text-label text-fg-subtle uppercase">Empty spaces found</h3>
          {detection && detection.candidates.length === 0 && <p className="text-fg-muted mt-2 text-sm">No enclosed empty space was found — the building will be solid. If there should be a courtyard, make the gap size smaller or the minimum size smaller below.</p>}
          <ul className="mt-2 flex flex-col gap-1.5">
            {detection?.candidates.map((c, i) => (
              <li key={c.id}>
                <label className={cn("border-border flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm", ticked.has(c.id) && "border-[#c2571a] bg-[#fdf1e8]")}>
                  <input type="checkbox" checked={ticked.has(c.id)} onChange={() => toggle(c.id)} className="size-4" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">Space {i + 1} — {c.areaPct}% of the building</span>
                    <span className="text-fg-muted block text-xs">{c.roundness >= 0.35 ? "Looks like a courtyard / light-well" : "Long and thin — looks like a corridor"}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-label text-fg-subtle uppercase">Detection</h3>
          <label className="flex flex-col gap-1 text-sm">Door gaps closed up to <b>{gap}</b>
            <input type="range" min={1} max={10} value={gap} onChange={(e) => setGap(Number(e.target.value))} onPointerUp={() => void run()} onKeyUp={() => void run()} />
          </label>
          <label className="flex flex-col gap-1 text-sm">Cut off thin parts (road, boundary bar) thinner than <b>{thin * 2}</b>
            <input type="range" min={0} max={30} value={thin} onChange={(e) => setThin(Number(e.target.value))} onPointerUp={() => void run()} onKeyUp={() => void run()} />
            <span className="text-fg-muted text-xs">Raise it until the road is gone from the green outline; lower it if a real narrow wing disappears.</span>
          </label>
          <label className="flex flex-col gap-1 text-sm">Smallest space offered: <b>{minVoid}%</b>
            <input type="range" min={0.3} max={6} step={0.1} value={minVoid} onChange={(e) => setMinVoid(Number(e.target.value))} onPointerUp={() => void run()} onKeyUp={() => void run()} />
          </label>
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-label text-fg-subtle uppercase">The building in 3D</h3>
          <label className="flex flex-col gap-1 text-sm">Top of the drawing points to (compass): <b>{north}°</b>
            <input type="range" min={0} max={359} value={north} onChange={(e) => setNorth(Number(e.target.value))} />
            <span className="text-fg-muted text-xs">0° = the top of the drawing is North. 90° = it points East.</span>
          </label>
          <label className="flex flex-col gap-1 text-sm">One floor is this tall (feet)
            <input type="number" min={6} max={30} step={0.5} value={height} onChange={(e) => setHeight(Number(e.target.value))} className="border-border-strong bg-bg w-28 rounded-xl border px-3 py-2 text-sm" />
          </label>
        </div>

        {error && <p role="alert" className="bg-error-soft text-error rounded-lg p-2.5 text-xs">{error}</p>}
        {message && <p role="status" className="bg-success-soft text-success rounded-lg p-2.5 text-xs">{message}</p>}
        <Button type="button" onClick={save} loading={saving} disabled={!detection || detection.outer.length === 0}>Save the building shape</Button>
      </div>
    </div>
  );
}
