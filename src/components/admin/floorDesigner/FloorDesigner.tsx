"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MoveHorizontal } from "lucide-react";
import { ArrowLeft, Download, FilePlus2, FolderOpen, Hand, ImageUp, Maximize, Maximize2, Minimize2, MousePointer2, Redo2, Save, Square, Type, Undo2, Minus, Plus, Spline } from "lucide-react";
import { duplicate, group, patchEls, remove, reorder, rotateSelection, scaleSelection, stretchEls, ungroup, type Order, type StretchRect } from "@/lib/floorDesigner/actions";
import { loadBackground, renderPdfPage, type Background } from "@/lib/floorDesigner/background";
import { exportSvg } from "@/lib/floorDesigner/exportSvg";
import { boundsOf } from "@/lib/floorDesigner/geometry";
import { EMPTY_DOC, type CustomSymbol, type Doc } from "@/lib/floorDesigner/types";
import { cn } from "@/lib/utils";
import { DesignerCanvas } from "./DesignerCanvas";
import { LibraryPanel } from "./LibraryPanel";
import { PropertiesPanel } from "./PropertiesPanel";
import { DEFAULT_SETTINGS, withGroups, type DesignerSettings, type Tool, type View } from "./shared";
import { useDesigner } from "./useDesigner";

const TOOLS: { id: Tool; label: string; hint: string; key: string; icon: React.ReactNode }[] = [
  { id: "select", label: "Select", hint: "Pick, move, resize and rotate (V)", key: "v", icon: <MousePointer2 className="size-4" aria-hidden /> },
  { id: "wall", label: "Wall", hint: "Click to start, click for each corner, double-click to finish (W)", key: "w", icon: <Spline className="size-4" aria-hidden /> },
  { id: "rect", label: "Room", hint: "Drag a rectangle of four walls (B)", key: "b", icon: <Square className="size-4" aria-hidden /> },
  { id: "text", label: "Text", hint: "Click to add a label (T)", key: "t", icon: <Type className="size-4" aria-hidden /> },
  { id: "stretch", label: "Stretch", hint: "Resize a room: drag a window round the part to move, then drag inside it. Furniture keeps its size (S)", key: "s", icon: <MoveHorizontal className="size-4" aria-hidden /> },
  { id: "pan", label: "Pan", hint: "Drag the view (or hold Space)", key: "h", icon: <Hand className="size-4" aria-hidden /> },
];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * The built-in floor-plan designer: draw walls, drop furniture and symbols from the library, label rooms, trace over a reference
 * picture or PDF, and export a clean vector SVG. Self-contained — it reads nothing from and writes nothing to the rest of the site.
 */
export function FloorDesigner() {
  const designer = useDesigner();
  const { doc } = designer;
  const [tool, setTool] = useState<Tool>("select");
  const [placing, setPlacing] = useState<string | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [settings, setSettings] = useState<DesignerSettings>(DEFAULT_SETTINGS);
  const [view, setView] = useState<View>({ px: 80, py: 80, k: 0.4 });
  const [bg, setBg] = useState<Background | null>(null);
  const [panHeld, setPanHeld] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [omitText, setOmitText] = useState(false);
  const [webStyle, setWebStyle] = useState(true);
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const pdfBuffer = useRef<ArrayBuffer | null>(null);
  const bgFile = useRef<HTMLInputElement>(null);
  const openFile = useRef<HTMLInputElement>(null);
  const [focusText, setFocusText] = useState(0);
  const [stretchArea, setStretchArea] = useState<StretchRect | null>(null);
  // Opens full screen (over the admin chrome) by default: the drawing space is the whole point of this page.
  const [full, setFull] = useState(true);

  // Keep the page behind from scrolling while full screen, and refit the drawing when the space changes.
  useEffect(() => {
    document.body.style.overflow = full ? "hidden" : "";
    const t = window.setTimeout(() => fitViewRef.current?.(), 80);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = "";
    };
  }, [full]);
  const fitViewRef = useRef<(() => void) | null>(null);

  const flash = useCallback((tone: "ok" | "error", text: string) => {
    setMessage({ tone, text });
    window.setTimeout(() => setMessage((m) => (m?.text === text ? null : m)), 4000);
  }, []);

  const els = doc.els;
  const hasSelection = selection.length > 0;
  const selectionIds = useMemo(() => selection.filter((id) => els.some((e) => e.id === id)), [selection, els]);

  // After text is added, put the cursor in its Content box.
  useEffect(() => {
    if (focusText) window.setTimeout(() => textRef.current?.select(), 60);
  }, [focusText]);

  // ----- actions -----
  const doDuplicate = useCallback(() => {
    if (!selectionIds.length) return;
    const r = duplicate(designer.docRef.current, selectionIds);
    designer.commit(r.doc);
    setSelection(r.ids);
  }, [designer, selectionIds]);
  const doDelete = useCallback(() => {
    if (!selectionIds.length) return;
    designer.commit(remove(designer.docRef.current, selectionIds));
    setSelection([]);
  }, [designer, selectionIds]);
  const doGroup = useCallback(() => designer.commit(group(designer.docRef.current, selectionIds)), [designer, selectionIds]);
  const doUngroup = useCallback(() => designer.commit(ungroup(designer.docRef.current, selectionIds)), [designer, selectionIds]);
  const doRotate = useCallback((deg: number) => designer.commit(rotateSelection(designer.docRef.current, selectionIds, deg)), [designer, selectionIds]);
  const doScale = useCallback((factor: number) => designer.commit(scaleSelection(designer.docRef.current, selectionIds, factor)), [designer, selectionIds]);
  const doStretch = useCallback(
    (dx: number, dy: number) => {
      if (!stretchArea || (!dx && !dy)) return;
      designer.commit((d) => ({ ...d, els: stretchEls(d.els, stretchArea, dx, dy) }));
      setStretchArea({ a: { x: stretchArea.a.x + dx, y: stretchArea.a.y + dy }, b: { x: stretchArea.b.x + dx, y: stretchArea.b.y + dy } });
    },
    [designer, stretchArea],
  );
  const doOrder = useCallback((how: Order) => designer.commit(reorder(designer.docRef.current, selectionIds, how)), [designer, selectionIds]);

  const fitView = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const b = boundsOf(designer.docRef.current.els);
    const bounds = b ?? { x0: 0, y0: 0, x1: 1000, y1: 700 };
    const w = bounds.x1 - bounds.x0 || 1000;
    const h = bounds.y1 - bounds.y0 || 700;
    const k = Math.min(1.2, Math.max(0.03, Math.min((wrap.clientWidth - 80) / w, (wrap.clientHeight - 80) / h)));
    setView({ k, px: (wrap.clientWidth - w * k) / 2 - bounds.x0 * k, py: (wrap.clientHeight - h * k) / 2 - bounds.y0 * k });
  }, [designer.docRef]);

  fitViewRef.current = fitView;

  const zoomBy = (factor: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    setView((v) => {
      const nk = Math.min(8, Math.max(0.04, v.k * factor));
      const cx = wrap.clientWidth / 2;
      const cy = wrap.clientHeight / 2;
      return { k: nk, px: cx - ((cx - v.px) / v.k) * nk, py: cy - ((cy - v.py) / v.k) * nk };
    });
  };

  useEffect(() => {
    if (designer.loaded) fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designer.loaded]);

  // ----- keyboard -----
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.code === "Space") {
        e.preventDefault();
        setPanHeld(true);
        return;
      }
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) designer.redo();
        else designer.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        designer.redo();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        doDuplicate();
      } else if (mod && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (e.shiftKey) doUngroup();
        else doGroup();
      } else if (mod && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelection(designer.docRef.current.els.map((x) => x.id));
      } else if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveNow();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        doDelete();
      } else if (e.key === "Escape") {
        setPlacing(null);
        setSelection([]);
        setTool("select");
      } else if (e.key.startsWith("Arrow") && selectionIds.length) {
        e.preventDefault();
        const step = e.shiftKey ? 50 : 5;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        designer.commit((d) => patchEls(d, selectionIds, (el) => (el.type === "wall" ? { ...el, a: { x: el.a.x + dx, y: el.a.y + dy }, b: { x: el.b.x + dx, y: el.b.y + dy } } : { ...el, x: el.x + dx, y: el.y + dy, ...(el.type === "item" ? { wallId: undefined, t: undefined, side: undefined } : {}) })));
      } else if (!mod && selectionIds.length && e.key.toLowerCase() === "r") {
        // R turns whatever is picked a quarter turn (Shift+R the other way) — it no longer switches tools.
        e.preventDefault();
        doRotate(e.shiftKey ? -90 : 90);
      } else if (!mod && selectionIds.length && e.key.toLowerCase() === "f") {
        e.preventDefault();
        designer.commit((d) => patchEls(d, selectionIds, (el) => (el.type === "item" ? { ...el, flipX: !el.flipX } : el)));
      } else if (!mod) {
        const t = TOOLS.find((x) => x.key === e.key.toLowerCase());
        if (t) {
          setTool(t.id);
          setPlacing(null);
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") setPanHeld(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designer, doDelete, doDuplicate, doGroup, doUngroup, doRotate, selectionIds]);

  function saveNow() {
    try {
      window.localStorage.setItem("shopno-floor-designer-v1", JSON.stringify(designer.docRef.current));
      flash("ok", "Saved in this browser. Use “Download project” to keep a copy on your computer.");
    } catch {
      flash("error", "This browser wouldn't store it — use “Download project” instead.");
    }
  }

  function exportNow() {
    if (doc.els.length === 0) return flash("error", "Nothing to export yet — draw something first.");
    download("floor-plan.svg", exportSvg(doc, { omitText, outlineOnly: webStyle }), "image/svg+xml");
    flash("ok", "Exported floor-plan.svg (the reference picture is not included).");
  }

  /** A picture of the plan (PNG, on white) — handy for sending on WhatsApp or previewing in Explorer, which shows no thumbnail for .svg files. */
  async function exportPng() {
    if (doc.els.length === 0) return flash("error", "Nothing to export yet — draw something first.");
    try {
      const svg = exportSvg(doc, { omitText });
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("render"));
        img.src = url;
      });
      const scale = Math.min(4, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d")!;
      // White paper behind the drawing: viewers like Photos show transparency as dark, which hides the black walls.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob) return flash("error", "Couldn't make the picture.");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "floor-plan.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        flash("ok", "Exported floor-plan.png (white background; use the SVG for editing).");
      }, "image/png");
    } catch {
      flash("error", "Couldn't make the picture.");
    }
  }

  async function onBackground(file: File | undefined) {
    if (!file) return;
    try {
      const next = await loadBackground(file, pdfBuffer);
      setBg(next);
      setTool("background");
      flash("ok", next.pdf ? `PDF loaded (page 1 of ${next.pdf.pages}). Drag it into place, then set its real width on the right.` : "Picture loaded. Drag it into place, then set its real width on the right.");
    } catch (e) {
      flash("error", e instanceof Error ? e.message : "Couldn't open that file.");
    }
    if (bgFile.current) bgFile.current.value = "";
  }

  async function onBgPage(page: number) {
    if (!bg?.pdf || !pdfBuffer.current) return;
    try {
      const r = await renderPdfPage(pdfBuffer.current, page);
      setBg({ ...bg, src: r.src, pxW: r.pxW, pxH: r.pxH, pdf: { pages: r.pages, page } });
    } catch {
      flash("error", "Couldn't draw that PDF page.");
    }
  }

  async function onOpenProject(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Doc;
      if (parsed?.version !== 1 || !Array.isArray(parsed.els)) throw new Error("not a project");
      designer.replace({ ...EMPTY_DOC, ...parsed, customSymbols: parsed.customSymbols ?? [] });
      setSelection([]);
      window.setTimeout(fitView, 50);
      flash("ok", "Project opened.");
    } catch {
      flash("error", "That isn't a floor-plan project file.");
    }
    if (openFile.current) openFile.current.value = "";
  }

  function newProject() {
    if (doc.els.length && !window.confirm("Start a new drawing? The current one stays in Undo until you close this page.")) return;
    designer.replace(EMPTY_DOC);
    setSelection([]);
  }

  const addCustom = (s: CustomSymbol) => designer.commit((d) => ({ ...d, customSymbols: [...d.customSymbols, s] }));
  const removeCustom = (id: string) => {
    if (doc.els.some((e) => e.type === "item" && e.symbol === id) && !window.confirm("This symbol is used in the drawing. Remove it anyway? Those pieces will disappear.")) return;
    designer.commit((d) => ({ ...d, customSymbols: d.customSymbols.filter((c) => c.id !== id), els: d.els.filter((e) => !(e.type === "item" && e.symbol === id)) }));
  };

  const savedLabel = designer.savedAt ? `Auto-saved ${new Date(designer.savedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "";

  return (
    <div className={cn("flex flex-col gap-2", full ? "bg-bg fixed inset-0 z-[100] p-2" : "h-[calc(100dvh-9rem)] min-h-[34rem]")}>
      {/* top toolbar */}
      <div className="bg-surface-raised border-border flex flex-wrap items-center gap-2 rounded-2xl border px-3 py-2">
        {full && (
          <Link href="/admin/settings/blueprint-ai" className="border-border bg-bg flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium"><ArrowLeft className="size-4" aria-hidden />Admin</Link>
        )}
        <TopBtn label="Undo (Ctrl+Z)" onClick={designer.undo} disabled={!designer.canUndo}><Undo2 className="size-4" aria-hidden /></TopBtn>
        <TopBtn label="Redo (Ctrl+Y)" onClick={designer.redo} disabled={!designer.canRedo}><Redo2 className="size-4" aria-hidden /></TopBtn>
        <span className="bg-border mx-1 h-6 w-px" />
        <TopBtn label="Zoom out" onClick={() => zoomBy(1 / 1.25)}><Minus className="size-4" aria-hidden /></TopBtn>
        <span className="text-fg-muted w-12 text-center text-xs tabular-nums">{Math.round(view.k * 100)}%</span>
        <TopBtn label="Zoom in" onClick={() => zoomBy(1.25)}><Plus className="size-4" aria-hidden /></TopBtn>
        <TopBtn label="Fit the drawing to the screen" onClick={fitView}><Maximize className="size-4" aria-hidden /></TopBtn>
        <span className="bg-border mx-1 h-6 w-px" />
        <TopBtn label={full ? "Exit full screen" : "Full screen"} onClick={() => setFull((f) => !f)}>{full ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}</TopBtn>
        <TopBtn label="New drawing" onClick={newProject}><FilePlus2 className="size-4" aria-hidden /></TopBtn>
        <TopBtn label="Open a project file (.json)" onClick={() => openFile.current?.click()}><FolderOpen className="size-4" aria-hidden /></TopBtn>
        <input ref={openFile} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void onOpenProject(e.target.files?.[0])} />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {message ? <span role="status" className={cn("text-xs", message.tone === "error" ? "text-error" : "text-success")}>{message.text}</span> : <span className="text-fg-subtle text-xs">{savedLabel}</span>}
          <label className="text-fg-muted flex items-center gap-1.5 text-xs" title="For the client app's blue plan sheet: furniture is drawn as see-through outlines instead of solid blocks. The Export PNG stays normal.">
            <input type="checkbox" checked={webStyle} onChange={(e) => setWebStyle(e.target.checked)} className="size-3.5" />Website style
          </label>
          <label className="text-fg-muted flex items-center gap-1.5 text-xs" title="The website's blueprint upload refuses <text>; this leaves labels out of the exported file.">
            <input type="checkbox" checked={omitText} onChange={(e) => setOmitText(e.target.checked)} className="size-3.5" />Leave text out
          </label>
          <button type="button" onClick={saveNow} className="border-border bg-bg flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium"><Save className="size-4" aria-hidden />Save</button>
          <button type="button" onClick={() => download("floor-plan-project.json", JSON.stringify(doc), "application/json")} className="border-border bg-bg rounded-lg border px-3 py-2 text-sm font-medium">Download project</button>
          <button type="button" onClick={() => void exportPng()} className="border-border bg-bg rounded-lg border px-3 py-2 text-sm font-medium" title="A picture you can open or send anywhere">Export PNG</button>
          <button type="button" onClick={exportNow} className="bg-accent text-accent-foreground flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold"><Download className="size-4" aria-hidden />Export SVG</button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[15rem_minmax(0,1fr)_16rem] gap-2">
        {/* left: tools + library */}
        <aside className="bg-surface-raised border-border flex min-h-0 flex-col gap-3 rounded-2xl border p-3">
          <div className="grid grid-cols-3 gap-1.5" role="toolbar" aria-label="Tools">
            {TOOLS.map((t) => (
              <button key={t.id} type="button" title={t.hint} aria-pressed={tool === t.id && !placing} onClick={() => { setTool(t.id); setPlacing(null); }} className={cn("flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] font-medium", tool === t.id && !placing ? "border-accent bg-accent text-accent-foreground" : "border-border bg-bg")}>
                {t.icon}{t.label}
              </button>
            ))}
            <button type="button" title="Place a JPG, PNG or PDF to trace over" onClick={() => bgFile.current?.click()} className="border-border bg-bg flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] font-medium"><ImageUp className="size-4" aria-hidden />Background</button>
            <input ref={bgFile} type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => void onBackground(e.target.files?.[0])} />
          </div>
          {bg && (
            <button type="button" onClick={() => { setTool("background"); setPlacing(null); }} aria-pressed={tool === "background"} className={cn("rounded-lg border px-3 py-1.5 text-xs font-medium", tool === "background" ? "border-accent bg-accent text-accent-foreground" : "border-border bg-bg")}>
              Move background
            </button>
          )}
          {tool === "wall" && <p className="text-fg-muted text-xs">Click to start a wall, click each corner, double-click or press Esc to stop.</p>}
          {placing && <p className="text-fg-muted text-xs">Click on the drawing to place it. Hold Shift to place several. Doors and windows snap onto the nearest wall.</p>}
          <LibraryPanel custom={doc.customSymbols} placing={placing} onPick={(id) => { setPlacing(id); setTool("select"); setSelection([]); }} onAddCustom={addCustom} onRemoveCustom={removeCustom} />
        </aside>

        {/* centre: canvas */}
        <div ref={wrapRef} className="border-border relative min-h-0 overflow-hidden rounded-2xl border">
          <DesignerCanvas
            designer={designer}
            selection={selectionIds}
            setSelection={(ids) => setSelection(withGroups(designer.docRef.current.els, ids))}
            tool={tool}
            setTool={setTool}
            placing={placing}
            setPlacing={setPlacing}
            view={view}
            setView={setView}
            settings={settings}
            bg={bg}
            setBg={setBg}
            panHeld={panHeld}
            onTextCreated={() => setFocusText((n) => n + 1)}
            stretchArea={stretchArea}
            setStretchArea={setStretchArea}
          />
          {doc.els.length === 0 && !bg && (
            <p className="text-fg-subtle pointer-events-none absolute inset-x-0 top-6 text-center text-sm">Pick the Wall tool and click to draw, or choose a piece from the library.</p>
          )}
        </div>

        {/* right: properties */}
        <aside className="bg-surface-raised border-border flex min-h-0 flex-col gap-3 rounded-2xl border p-3">
          <h2 className="text-sm font-semibold">{hasSelection ? "Properties" : "Settings"}</h2>
          <PropertiesPanel
            designer={designer}
            selection={selectionIds}
            settings={settings}
            setSettings={setSettings}
            bg={bg}
            setBg={setBg}
            onBgPage={(p) => void onBgPage(p)}
            onDuplicate={doDuplicate}
            onDelete={doDelete}
            onGroup={doGroup}
            onUngroup={doUngroup}
            onOrder={doOrder}
            onRotate={doRotate}
            onScale={doScale}
            tool={tool}
            stretchArea={stretchArea}
            onStretch={doStretch}
            onClearStretch={() => setStretchArea(null)}
            onStretchSelection={() => {
              const b = boundsOf(designer.docRef.current.els.filter((e) => selectionIds.includes(e.id)));
              if (!b) return;
              // The window = the picked area plus a little margin, so walls ending right at its edge come along.
              setStretchArea({ a: { x: b.x0 - 20, y: b.y0 - 20 }, b: { x: b.x1 + 20, y: b.y1 + 20 } });
              setSelection([]);
              setTool("stretch");
            }}
            textRef={textRef}
          />
        </aside>
      </div>
    </div>
  );
}

function TopBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className="border-border bg-bg grid size-9 place-items-center rounded-lg border disabled:opacity-35">
      {children}
    </button>
  );
}
