"use client";

import { useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, ArrowDownToLine, ArrowUpToLine, Bold, ChevronDown, ChevronUp, Copy, RotateCcw, RotateCw, FlipHorizontal2, Group, Trash2, Ungroup } from "lucide-react";
import type { Background } from "@/lib/floorDesigner/background";
import { dist, round1, wallLength } from "@/lib/floorDesigner/geometry";
import { patchEls, type Order, type StretchRect } from "@/lib/floorDesigner/actions";
import { symbolById } from "@/lib/floorDesigner/symbols";
import { FONTS, type CustomSymbol, type El, type Item, type TextAlign, type TextEl, type Wall } from "@/lib/floorDesigner/types";
import { cn } from "@/lib/utils";
import { lengthLabel } from "./DesignerCanvas";
import type { Designer } from "./useDesigner";
import type { DesignerSettings, Tool } from "./shared";

interface Props {
  designer: Designer;
  selection: string[];
  settings: DesignerSettings;
  setSettings: (s: DesignerSettings) => void;
  bg: Background | null;
  setBg: (b: Background | null) => void;
  onBgPage: (page: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onOrder: (how: Order) => void;
  onRotate: (deg: number) => void;
  onScale: (factor: number) => void;
  tool: Tool;
  stretchArea: StretchRect | null;
  onStretch: (dx: number, dy: number) => void;
  onClearStretch: () => void;
  onStretchSelection: () => void;
  textRef: React.RefObject<HTMLTextAreaElement | null>;
}

const input = "border-border bg-bg w-full rounded-lg border px-2.5 py-1.5 text-sm";
const label = "text-fg-subtle text-[11px] font-semibold uppercase";

function Num({ value, onChange, designer, step = 1, min, max, suffix }: { value: number; onChange: (n: number) => void; designer: Designer; step?: number; min?: number; max?: number; suffix?: string }) {
  return (
    <span className="relative block">
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={Number.isFinite(value) ? round1(value) : 0}
        onFocus={() => designer.begin()}
        onBlur={() => designer.end()}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(n);
        }}
        className={cn(input, suffix && "pr-8")}
      />
      {suffix && <span className="text-fg-subtle pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs">{suffix}</span>}
    </span>
  );
}

const Field = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <label className="flex flex-col gap-1">
    <span className={label}>{name}</span>
    {children}
  </label>
);

/** The right-hand panel: everything about what is picked (or, with nothing picked, the drawing settings and the reference picture). */
export function PropertiesPanel({ designer, selection, settings, setSettings, bg, setBg, onBgPage, onDuplicate, onDelete, onGroup, onUngroup, onOrder, onRotate, onScale, tool, stretchArea, onStretch, onClearStretch, onStretchSelection, textRef }: Props) {
  const { doc } = designer;
  const els = doc.els.filter((e) => selection.includes(e.id));
  const one = els.length === 1 ? els[0] : null;
  const patch = (fn: Parameters<typeof patchEls>[2]) => designer.live((d) => patchEls(d, selection, fn));
  const hasGroup = els.some((e) => e.groupId);
  const customOf = (id: string): CustomSymbol | undefined => doc.customSymbols.find((c) => c.id === id);
  const fileOnce = useRef(null);
  void fileOnce;

  return (
    <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      {tool === "stretch" ? (
        <StretchPanel area={stretchArea} onStretch={onStretch} onClear={onClearStretch} />
      ) : els.length === 0 ? (
        <>
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Drawing settings</h3>
            <Field name="New wall thickness">
              <Num designer={designer} value={settings.wallThickness} min={2} max={60} suffix="cm" onChange={(n) => setSettings({ ...settings, wallThickness: Math.min(60, Math.max(2, n)) })} />
            </Field>
            {[["grid", "Snap to grid (10 cm)"], ["angle", "Snap wall angles (15°)"], ["lockAspect", "Keep proportions when resizing"], ["showGrid", "Show grid"]].map(([key, text]) => (
              <label key={key} className="flex items-center justify-between gap-3 text-sm">
                {text}
                <input type="checkbox" className="size-4" checked={settings[key as keyof DesignerSettings] as boolean} onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} />
              </label>
            ))}
            <p className="text-fg-muted text-xs">Hold Alt while drawing or dragging to switch snapping off for that move. Shift while resizing toggles proportions.</p>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Reference picture</h3>
            {!bg ? (
              <p className="text-fg-muted text-xs">Use “Background” in the left panel to place a JPG, PNG or PDF behind the drawing. It is never part of the exported SVG.</p>
            ) : (
              <>
                <label className="flex items-center justify-between gap-3 text-sm">Show
                  <input type="checkbox" className="size-4" checked={bg.visible} onChange={(e) => setBg({ ...bg, visible: e.target.checked })} />
                </label>
                <Field name={`Opacity ${Math.round(bg.opacity * 100)}%`}>
                  <input type="range" min={5} max={100} value={Math.round(bg.opacity * 100)} onChange={(e) => setBg({ ...bg, opacity: Number(e.target.value) / 100 })} />
                </Field>
                <Field name={`Rotate picture ${Math.round(bg.rotation ?? 0)}°`}>
                  <div className="flex items-center gap-1.5">
                    <button type="button" title="Turn 90° left" onClick={() => setBg({ ...bg, rotation: (((bg.rotation ?? 0) - 90) % 360 + 360) % 360 })} className="border-border bg-bg grid size-9 shrink-0 place-items-center rounded-lg border"><RotateCcw className="size-4" aria-hidden /></button>
                    <button type="button" title="Turn 90° right" onClick={() => setBg({ ...bg, rotation: ((bg.rotation ?? 0) + 90) % 360 })} className="border-border bg-bg grid size-9 shrink-0 place-items-center rounded-lg border"><RotateCw className="size-4" aria-hidden /></button>
                    <input type="range" min={-180} max={180} step={0.5} value={Math.max(-180, Math.min(180, (bg.rotation ?? 0) > 180 ? (bg.rotation ?? 0) - 360 : (bg.rotation ?? 0)))} onChange={(e) => setBg({ ...bg, rotation: ((Number(e.target.value) % 360) + 360) % 360 })} className="min-w-0 flex-1" aria-label="Fine rotation" />
                  </div>
                  <button type="button" onClick={() => setBg({ ...bg, rotation: 0 })} className="text-accent self-start text-xs font-semibold">Reset rotation</button>
                </Field>
                <Field name="Real width of the picture">
                  <Num designer={designer} value={bg.width / 100} step={0.1} min={0.5} suffix="m" onChange={(n) => setBg({ ...bg, width: Math.max(50, n * 100) })} />
                </Field>
                {bg.pdf && bg.pdf.pages > 1 && (
                  <Field name={`PDF page (1–${bg.pdf.pages})`}>
                    <select value={bg.pdf.page} onChange={(e) => onBgPage(Number(e.target.value))} className={input}>
                      {Array.from({ length: bg.pdf.pages }, (_, i) => <option key={i} value={i + 1}>Page {i + 1}</option>)}
                    </select>
                  </Field>
                )}
                <p className="text-fg-muted text-xs">Choose “Move background” in the left panel to drag it into place. Set its real width so walls you trace come out at the right size.</p>
              </>
            )}
          </section>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Actions">
            <ActionBtn label="Duplicate (Ctrl+D)" onClick={onDuplicate}><Copy className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Delete (Del)" onClick={onDelete} danger><Trash2 className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Group (Ctrl+G)" onClick={onGroup} disabled={els.length < 2}><Group className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Ungroup (Ctrl+Shift+G)" onClick={onUngroup} disabled={!hasGroup}><Ungroup className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Bring forward" onClick={() => onOrder("forward")}><ChevronUp className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Send backward" onClick={() => onOrder("backward")}><ChevronDown className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Bring to front" onClick={() => onOrder("front")}><ArrowUpToLine className="size-4" aria-hidden /></ActionBtn>
            <ActionBtn label="Send to back" onClick={() => onOrder("back")}><ArrowDownToLine className="size-4" aria-hidden /></ActionBtn>
          </div>

          <section className="flex flex-col gap-1.5">
            <span className={label}>Turn {els.length > 1 ? "all picked" : "it"}</span>
            <div className="flex flex-wrap gap-1.5">
              {[[-90, "↺ 90°"], [90, "↻ 90°"], [-15, "↺ 15°"], [15, "↻ 15°"]].map(([deg, text]) => (
                <button key={text as string} type="button" onClick={() => onRotate(deg as number)} className="border-border bg-bg rounded-lg border px-2.5 py-1.5 text-xs font-medium">{text}</button>
              ))}
            </div>
          </section>
          {els.length > 1 && (
            <section className="flex flex-col gap-1.5 rounded-xl border border-[#f0d9b5] bg-[#fdf6e8] p-3">
              <span className={label}>Change the room's size</span>
              <p className="text-fg-muted text-xs">Only the walls get longer or shorter — furniture, doors and windows keep their size and just move.</p>
              <button type="button" onClick={onStretchSelection} className="bg-accent text-accent-foreground rounded-lg px-3 py-2 text-sm font-semibold">Stretch this area</button>
            </section>
          )}
          <ResizeRow onScale={onScale} many={els.length > 1} />
          {!one && <p className="text-fg-muted text-sm">{els.length} things picked. Drag to move them together, or group them.</p>}

          {one?.type === "wall" && <WallProps wall={one} designer={designer} />}
          {one?.type === "item" && <ItemProps item={one} designer={designer} lock={settings.lockAspect} name={symbolById(one.symbol)?.name ?? customOf(one.symbol)?.name ?? "Symbol"} onPatch={patch} />}
          {one?.type === "text" && <TextProps t={one} designer={designer} onPatch={patch} textRef={textRef} />}
        </>
      )}
    </div>
  );
}

/** Resize a room after it was furnished: only the walls get longer or shorter; furniture, doors and windows keep their size. */
function StretchPanel({ area, onStretch, onClear }: { area: StretchRect | null; onStretch: (dx: number, dy: number) => void; onClear: () => void }) {
  const [dx, setDx] = useState("0");
  const [dy, setDy] = useState("0");
  const apply = () => {
    onStretch(Number(dx) || 0, Number(dy) || 0);
    setDx("0");
    setDy("0");
  };
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Stretch (change a room's size)</h3>
      <ol className="text-fg-muted list-decimal space-y-1 pl-4 text-xs">
        <li>Drag a window round the <b>part you want to move</b> (for example the right half of the house, including its wall).</li>
        <li>Drag <b>inside the orange window</b> to pull it, or type how far below. The walls get longer or shorter; furniture, doors and windows keep their size and move with their wall.</li>
      </ol>
      {!area ? (
        <p className="bg-surface rounded-lg p-2.5 text-xs">No window yet — drag one on the drawing.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field name="Right (+) / left (−)">
              <input type="number" value={dx} onChange={(e) => setDx(e.target.value)} className={input} aria-label="Move right in cm" />
            </Field>
            <Field name="Down (+) / up (−)">
              <input type="number" value={dy} onChange={(e) => setDy(e.target.value)} className={input} aria-label="Move down in cm" />
            </Field>
          </div>
          <p className="text-fg-muted text-xs">In centimetres: 100 = 1 metre, 30 = about 1 foot.</p>
          <div className="flex gap-2">
            <button type="button" onClick={apply} className="bg-accent text-accent-foreground rounded-lg px-4 py-2 text-sm font-semibold">Stretch</button>
            <button type="button" onClick={onClear} className="border-border bg-bg rounded-lg border px-3 py-2 text-sm">New window</button>
          </div>
        </>
      )}
    </section>
  );
}

/** Make everything picked bigger or smaller together (about its middle): quick steps, or type an exact percentage. */
function ResizeRow({ onScale, many }: { onScale: (factor: number) => void; many: boolean }) {
  const [pct, setPct] = useState("120");
  return (
    <section className="flex flex-col gap-1.5">
      <span className={label}>Make {many ? "all picked" : "it"} bigger / smaller</span>
      <div className="flex flex-wrap gap-1.5">
        {[[0.5, "½"], [0.9, "−10%"], [1.1, "+10%"], [2, "×2"]].map(([f, text]) => (
          <button key={text as string} type="button" onClick={() => onScale(f as number)} className="border-border bg-bg rounded-lg border px-2.5 py-1.5 text-xs font-medium">{text}</button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="relative block flex-1">
          <input type="number" min={5} max={2000} value={pct} onChange={(e) => setPct(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { const n = Number(pct); if (n > 0) onScale(n / 100); } }} className={cn(input, "pr-7")} aria-label="Scale by percent" />
          <span className="text-fg-subtle pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs">%</span>
        </span>
        <button type="button" onClick={() => { const n = Number(pct); if (n > 0) onScale(n / 100); }} className="bg-accent text-accent-foreground rounded-lg px-3 py-2 text-xs font-semibold">Apply</button>
      </div>
      <p className="text-fg-muted text-xs">120 makes it 20% bigger, 80 makes it 20% smaller. Or drag the square at the picked area’s corner.</p>
    </section>
  );
}

function ActionBtn({ label: text, onClick, children, danger, disabled }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" title={text} aria-label={text} onClick={onClick} disabled={disabled} className={cn("border-border bg-bg grid size-9 place-items-center rounded-lg border disabled:opacity-35", danger ? "text-error" : "text-fg")}>
      {children}
    </button>
  );
}

function WallProps({ wall, designer }: { wall: Wall; designer: Designer }) {
  const len = wallLength(wall);
  const angle = (Math.atan2(wall.b.y - wall.a.y, wall.b.x - wall.a.x) * 180) / Math.PI;
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Wall</h3>
      <Field name="Thickness">
        <Num designer={designer} value={wall.thickness} min={2} max={60} suffix="cm" onChange={(n) => designer.live((d) => ({ ...d, els: d.els.map((e) => (e.id === wall.id && e.type === "wall" ? { ...e, thickness: Math.min(60, Math.max(2, n)) } : e)) }))} />
      </Field>
      <Field name="Length (from its first end)">
        <Num
          designer={designer}
          value={len}
          min={5}
          suffix="cm"
          onChange={(n) => {
            if (n < 5) return;
            const k = n / (dist(wall.a, wall.b) || 1);
            designer.live((d) => ({ ...d, els: d.els.map((e) => (e.id === wall.id && e.type === "wall" ? { ...e, b: { x: e.a.x + (e.b.x - e.a.x) * k, y: e.a.y + (e.b.y - e.a.y) * k } } : e)) }));
          }}
        />
      </Field>
      <p className="text-fg-muted text-xs">{lengthLabel(len)} · {Math.round(angle)}°</p>
    </section>
  );
}

function ItemProps({ item, designer, lock, name, onPatch }: { item: Item; designer: Designer; lock: boolean; name: string; onPatch: (fn: (e: El) => El) => void }) {
  const set = (fn: (i: Item) => Item) => onPatch((e) => (e.type === "item" ? fn(e) : e));
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{name}</h3>
      <div className="grid grid-cols-2 gap-2">
        <Field name="Width"><Num designer={designer} value={item.w} min={5} suffix="cm" onChange={(n) => set((i) => ({ ...i, w: Math.max(5, n), h: lock ? Math.max(5, (n * i.h) / i.w) : i.h }))} /></Field>
        <Field name="Height"><Num designer={designer} value={item.h} min={5} suffix="cm" onChange={(n) => set((i) => ({ ...i, h: Math.max(5, n), w: lock ? Math.max(5, (n * i.w) / i.h) : i.w }))} /></Field>
        <Field name="X"><Num designer={designer} value={item.x} suffix="cm" onChange={(n) => set((i) => ({ ...i, x: n, wallId: undefined, t: undefined, side: undefined }))} /></Field>
        <Field name="Y"><Num designer={designer} value={item.y} suffix="cm" onChange={(n) => set((i) => ({ ...i, y: n, wallId: undefined, t: undefined, side: undefined }))} /></Field>
      </div>
      {item.wallId && (
        <>
          <p className="bg-surface rounded-lg p-2.5 text-xs">Fixed to a wall: it slides along the wall when you drag it and moves with the wall. Drag it away from the wall to free it.</p>
          <button type="button" onClick={() => designer.commit((d) => ({ ...d, els: d.els.map((e) => (e.id === item.id && e.type === "item" ? { ...e, side: e.side === -1 ? 1 : -1 } : e)) }))} className="border-border bg-bg flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm">
            Open to the other side
          </button>
        </>
      )}
      <Field name="Rotation"><Num designer={designer} value={item.rot} step={5} suffix="°" onChange={(n) => set((i) => ({ ...i, rot: ((n % 360) + 360) % 360, wallId: undefined, t: undefined, side: undefined }))} /></Field>
      <button type="button" onClick={() => designer.commit((d) => ({ ...d, els: d.els.map((e) => (e.id === item.id && e.type === "item" ? { ...e, flipX: !e.flipX } : e)) }))} className="border-border bg-bg flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm">
        <FlipHorizontal2 className="size-4" aria-hidden />Flip left ↔ right
      </button>
    </section>
  );
}

function TextProps({ t, designer, onPatch, textRef }: { t: TextEl; designer: Designer; onPatch: (fn: (e: El) => El) => void; textRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const set = (fn: (i: TextEl) => TextEl) => onPatch((e) => (e.type === "text" ? fn(e) : e));
  const aligns: [TextAlign, React.ReactNode][] = [["left", <AlignLeft key="l" className="size-4" aria-hidden />], ["center", <AlignCenter key="c" className="size-4" aria-hidden />], ["right", <AlignRight key="r" className="size-4" aria-hidden />]];
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Text</h3>
      <Field name="Content">
        <textarea
          ref={textRef}
          value={t.text}
          rows={3}
          onFocus={() => designer.begin()}
          onBlur={() => designer.end()}
          onChange={(e) => set((i) => ({ ...i, text: e.target.value }))}
          className={input}
          placeholder="MASTER BEDROOM  or  12′ × 14′"
        />
      </Field>
      <Field name="Font">
        <select value={t.fontFamily} onChange={(e) => designer.commit((d) => patchEls(d, [t.id], (x) => (x.type === "text" ? { ...x, fontFamily: e.target.value } : x)))} className={input}>
          {FONTS.map((f) => <option key={f} value={f}>{f.split(",")[0].replace(/'/g, "")}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field name="Size"><Num designer={designer} value={t.fontSize} min={4} max={400} suffix="cm" onChange={(n) => set((i) => ({ ...i, fontSize: Math.min(400, Math.max(4, n)) }))} /></Field>
        <Field name="Rotation"><Num designer={designer} value={t.rot} step={5} suffix="°" onChange={(n) => set((i) => ({ ...i, rot: ((n % 360) + 360) % 360 }))} /></Field>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-pressed={t.bold} onClick={() => designer.commit((d) => patchEls(d, [t.id], (x) => (x.type === "text" ? { ...x, bold: !x.bold } : x)))} className={cn("border-border grid size-9 place-items-center rounded-lg border", t.bold ? "bg-accent text-accent-foreground" : "bg-bg")} title="Bold"><Bold className="size-4" aria-hidden /></button>
        {aligns.map(([a, icon]) => (
          <button key={a} type="button" aria-pressed={t.align === a} title={`Align ${a}`} onClick={() => designer.commit((d) => patchEls(d, [t.id], (x) => (x.type === "text" ? { ...x, align: a } : x)))} className={cn("border-border grid size-9 place-items-center rounded-lg border", t.align === a ? "bg-accent text-accent-foreground" : "bg-bg")}>{icon}</button>
        ))}
        <label className="border-border ml-auto flex items-center gap-2 rounded-lg border px-2 py-1 text-xs">
          Colour
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(t.color) ? t.color : "#1c1b19"} onChange={(e) => set((i) => ({ ...i, color: e.target.value }))} onFocus={() => designer.begin()} onBlur={() => designer.end()} className="size-6 cursor-pointer border-0 bg-transparent p-0" />
        </label>
      </div>
      <p className="text-fg-muted text-xs">Drag the small square at the text’s corner to resize it. Anchor: {t.align === "left" ? "left end" : t.align === "right" ? "right end" : "centre"} of the first line.</p>
    </section>
  );
}
