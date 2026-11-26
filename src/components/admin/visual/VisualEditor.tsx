"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, ImagePlus, Monitor, Redo2, RotateCcw, Smartphone, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { saveSiteEdits, uploadSiteImage } from "@/features/siteEdits/actions";
import { getBlueprintPanel, type BlueprintPanelData } from "@/features/siteEdits/blueprintPanel";
import { startViewAs, stopViewAs } from "@/features/siteEdits/viewAsActions";
import { saveBlueprintSlot, saveBlueprintVisibility } from "@/features/blueprintControl/actions";
import { THEME_FIELDS, type SiteEdits } from "@/lib/siteEdits";
import { cn } from "@/lib/utils";

export interface EditorProject {
  id: string;
  slug: string;
  name: string;
}
export interface EditorClient {
  userId: string;
  name: string;
  kind: string;
}

const PAGES = [
  { label: "Home", path: "/" },
  { label: "Projects", path: "/projects" },
  { label: "Properties", path: "/properties" },
  { label: "About", path: "/about" },
  { label: "Services", path: "/services" },
  { label: "Founder", path: "/founder" },
  { label: "Landowners", path: "/landowners" },
  { label: "Contact", path: "/contact" },
];

/** What the Admin has clicked in the preview. */
type Selection =
  | { kind: "text"; key: string; current: string }
  | { kind: "image"; key: string; current: string; alt: string };

type Target = { type: "page"; path: string; label: string } | { type: "project"; project: EditorProject } | { type: "client" };

const DESKTOP_WIDTH = 1280;
const DESKTOP_HEIGHT = 760;
// iPhone 14 Pro: 393 × 852 points of screen, inside a 12px black bezel (the bezel is part of the frame, so the page inside gets the true phone size).
const BEZEL = 12;
const PHONE_WIDTH = 393 + BEZEL * 2;
const PHONE_HEIGHT = 852 + BEZEL * 2;

const clone = (e: SiteEdits): SiteEdits => ({ text: { ...e.text }, images: { ...e.images }, theme: { ...e.theme } });
const same = (a: SiteEdits, b: SiteEdits) => JSON.stringify(a) === JSON.stringify(b);

function originalImagePath(src: string, win: Window): string {
  try {
    const url = new URL(src, win.location.origin);
    if (url.pathname === "/_next/image") return url.searchParams.get("url") ?? src;
    return url.origin === win.location.origin ? url.pathname + url.search : url.href;
  } catch {
    return src;
  }
}

function textNodeAt(doc: Document, x: number, y: number, fallback: Element): Text | null {
  const anyDoc = doc as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
  };
  const node = anyDoc.caretRangeFromPoint?.(x, y)?.startContainer ?? anyDoc.caretPositionFromPoint?.(x, y)?.offsetNode ?? null;
  if (node && node.nodeType === Node.TEXT_NODE && (node as Text).data.trim() && fallback.contains(node)) return node as Text;
  const walker = doc.createTreeWalker(fallback, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if ((n as Text).data.trim() && !n.parentElement?.closest("script,style,noscript")) return n as Text;
  }
  return null;
}

/**
 * Visual editor for the website and the client app. Public pages: click any heading, text, button or photo to change it,
 * pick theme colours, and "Save and publish" puts it live (the pages are never rewritten — see `siteEdits.ts`). Project
 * pages also show that project's blueprint controls. "Client app" shows the phone app exactly as one chosen client sees it,
 * read-only (see `lib/auth/viewAs.ts`).
 */
export function VisualEditor({ initial, projects, clients }: { initial: SiteEdits; projects: EditorProject[]; clients: EditorClient[] | null }) {
  const [target, setTarget] = useState<Target>({ type: "page", path: PAGES[0].path, label: PAGES[0].label });
  const [device, setDevice] = useState<"computer" | "phone">("computer");
  const [saved, setSaved] = useState<SiteEdits>(initial);
  const [draft, setDraft] = useState<SiteEdits>(initial);
  const [past, setPast] = useState<SiteEdits[]>([]);
  const [future, setFuture] = useState<SiteEdits[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [frameKey, setFrameKey] = useState(0);
  // "Actual size": the phone at its real size (the stage scrolls) instead of shrunk to fit the screen's height.
  const [actualSize, setActualSize] = useState(false);

  const [clientId, setClientId] = useState(clients?.[0]?.userId ?? "");
  const [viewReady, setViewReady] = useState(false);
  const [viewError, setViewError] = useState("");

  const [bp, setBp] = useState<BlueprintPanelData | null>(null);
  const [bpError, setBpError] = useState("");
  const [bpBusy, setBpBusy] = useState(false);
  const bpRef = useRef<HTMLElement>(null);

  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef(draft);
  // The colours the site is showing right now (read from the preview once it has loaded), so each picker opens on the real colour.
  const [baseColours, setBaseColours] = useState<Record<string, string>>({});
  const [stage, setStage] = useState({ w: DESKTOP_WIDTH, h: DESKTOP_HEIGHT });

  const isClient = target.type === "client";
  const effectiveDevice = isClient ? "phone" : device;
  const dirty = !same(draft, saved);
  const src = target.type === "page" ? target.path : target.type === "project" ? `/projects/${target.project.slug}` : "/portal";
  const showFrame = !isClient || viewReady;

  useEffect(() => {
    draftRef.current = draft;
    frameRef.current?.contentWindow?.__seApply?.(draft);
  }, [draft]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setStage({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Warn before leaving with changes that were never published.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Client app: start "view as" for the chosen client, and always end it when leaving that tab / the page.
  useEffect(() => {
    if (!isClient) return;
    let cancelled = false;
    setViewReady(false);
    setViewError("");
    if (!clientId) {
      setViewError("There is no client with an app account yet.");
      return;
    }
    startViewAs(clientId).then((result) => {
      if (cancelled) return;
      if (result.error) setViewError(result.error);
      else {
        setFrameKey((k) => k + 1);
        setViewReady(true);
      }
    });
    return () => {
      cancelled = true;
      void stopViewAs();
    };
  }, [isClient, clientId]);

  // Project page: load its blueprint controls.
  const projectId = target.type === "project" ? target.project.id : null;
  const loadBlueprints = useCallback(async (id: string) => {
    const result = await getBlueprintPanel(id);
    if ("error" in result) {
      setBp(null);
      setBpError(result.error);
    } else {
      setBp(result);
      setBpError("");
    }
  }, []);
  useEffect(() => {
    setBp(null);
    setBpError("");
    if (projectId) void loadBlueprints(projectId);
  }, [projectId, loadBlueprints]);

  const commit = useCallback((next: SiteEdits) => {
    setPast((p) => [...p.slice(-49), draftRef.current]);
    setFuture([]);
    setDraft(next);
  }, []);

  function undo() {
    const previous = past[past.length - 1];
    if (!previous) return;
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [draft, ...f]);
    setDraft(previous);
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, draft]);
    setDraft(next);
  }

  // Hook the public preview once it has loaded: turn a click into a selection instead of a navigation. (Never for the client app.)
  const hookFrame = useCallback(() => {
    const win = frameRef.current?.contentWindow;
    const doc = frameRef.current?.contentDocument;
    if (!win || !doc || !doc.head || doc.documentElement.dataset.seHooked) return;
    doc.documentElement.dataset.seHooked = "1";

    const style = doc.createElement("style");
    // Keep the preview free of a scrollbar so the frame looks like the real screen.
    style.textContent = `html{ scroll-behavior: auto !important; scrollbar-width: none; } ::-webkit-scrollbar{ display: none; }`;
    doc.head.appendChild(style);

    doc.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const el = e.target as Element;
        const orig = win.__seOrig;

        // Blueprint section of a project page → show that project's blueprint controls.
        if (el.closest("[data-blueprint-project]")) {
          bpRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          return;
        }

        const img = el.tagName === "IMG" ? (el as HTMLImageElement) : el.querySelector("img");
        const textNode = textNodeAt(doc, e.clientX, e.clientY, el);
        if (!textNode && img) {
          const key = img.dataset.seOrig ?? originalImagePath(img.currentSrc || img.src, win);
          setSelection({ kind: "image", key, current: draftRef.current.images[key] ?? key, alt: img.alt });
          return;
        }
        if (textNode) {
          const original = (orig?.get(textNode) ?? textNode.data).trim();
          const current = draftRef.current.text[original] ?? original;
          setSelection({ kind: "text", key: original, current });
          setText(current);
        }
      },
      true,
    );

    win.__seApply?.(draftRef.current);
  }, []);

  // The preview can finish loading before this component has attached its onLoad (e.g. a cached page), so also hook it on mount / page change.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const timer = window.setInterval(() => {
      if (isClient) {
        // Client app: no clicks to catch, just hide the preview's scrollbar (the page still scrolls).
        const doc = frame.contentDocument;
        if (doc?.head && !doc.getElementById("__se-noscroll")) {
          const style = doc.createElement("style");
          style.id = "__se-noscroll";
          style.textContent = "html{ scrollbar-width: none; } ::-webkit-scrollbar{ display: none; }";
          doc.head.appendChild(style);
          window.clearInterval(timer);
        }
        return;
      }
      if (frame.contentDocument?.readyState === "complete") {
        hookFrame();
        // The page applies drafts only once it has hydrated, so keep trying until it is ready, then paint the current draft.
        const win = frame.contentWindow;
        if (win?.__seApply) {
          win.__seApply(draftRef.current);
          setBaseColours(Object.fromEntries(THEME_FIELDS.map((t) => [t.variable, defaultColour(win, t.variable)])));
          window.clearInterval(timer);
        }
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [src, effectiveDevice, frameKey, isClient, hookFrame]);

  function applyText() {
    if (selection?.kind !== "text") return;
    const next = clone(draft);
    const value = text.trim() === selection.key ? undefined : text;
    if (value === undefined || value === "") delete next.text[selection.key];
    else next.text[selection.key] = value;
    commit(next);
    setSelection({ ...selection, current: text });
  }

  function resetSelection() {
    if (!selection) return;
    const next = clone(draft);
    if (selection.kind === "text") {
      delete next.text[selection.key];
      setText(selection.key);
    } else delete next.images[selection.key];
    commit(next);
    setSelection({ ...selection, current: selection.key });
  }

  function pickImage(file: File | undefined) {
    if (!file || selection?.kind !== "image") return;
    const form = new FormData();
    form.set("file", file);
    setMessage(null);
    startTransition(async () => {
      const result = await uploadSiteImage(form);
      if (!result.url) return setMessage({ tone: "error", text: result.error ?? "Couldn't upload that photo." });
      const next = clone(draftRef.current);
      next.images[selection.key] = result.url;
      commit(next);
      setSelection({ ...selection, current: result.url });
    });
  }

  function setColour(variable: string, value: string) {
    const next = clone(draft);
    next.theme[variable] = value;
    commit(next);
  }

  /** Drops one saved colour so the site falls back to its built-in default for it. */
  function resetColour(variable: string) {
    const next = clone(draft);
    delete next.theme[variable];
    commit(next);
  }

  function resetTheme() {
    commit({ ...clone(draft), theme: {} });
  }

  function publish() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveSiteEdits(draft);
      if (result.error || !result.saved) return setMessage({ tone: "error", text: result.error ?? "Couldn't save." });
      setSaved(result.saved);
      setMessage({ tone: "ok", text: "Published — the website now shows these changes." });
    });
  }

  function discard() {
    if (!dirty) return;
    setPast((p) => [...p.slice(-49), draft]);
    setFuture([]);
    setDraft(saved);
    setSelection(null);
  }

  // Blueprint controls save straight away (they are not part of "Save and publish"), then the preview reloads.
  async function blueprintSave(run: () => Promise<{ error?: string; saved?: boolean }>) {
    if (!bp) return;
    setBpBusy(true);
    setBpError("");
    try {
      const result = await run();
      if (result.error) setBpError(result.error);
      else {
        await loadBlueprints(bp.projectId);
        setFrameKey((k) => k + 1);
      }
    } finally {
      setBpBusy(false);
    }
  }
  function saveVisibility(next: { section: boolean; zoom: boolean }) {
    const form = new FormData();
    if (next.section) form.set("showBlueprints", "on");
    if (next.zoom) form.set("showZoom", "on");
    void blueprintSave(() => saveBlueprintVisibility(bp!.projectId, {}, form));
  }
  function saveSlot(kind: BlueprintPanelData["slots"][number]["kind"], label: string, show: boolean, file?: File, remove?: boolean) {
    const form = new FormData();
    form.set("label", label);
    if (show) form.set("show", "on");
    if (file) form.set("blueprint", file);
    if (remove) form.set("removeBlueprint", "on");
    void blueprintSave(() => saveBlueprintSlot(bp!.projectId, kind, {}, form));
  }

  const frameW = effectiveDevice === "computer" ? DESKTOP_WIDTH : PHONE_WIDTH;
  const frameH = effectiveDevice === "computer" ? DESKTOP_HEIGHT : PHONE_HEIGHT;
  // Fit the frame inside the stage both ways, so a tall phone never runs off the screen.
  const fitScale = Math.min(1, Math.max(0.2, (stage.w - 24) / frameW), Math.max(0.2, (stage.h - 24) / frameH));
  const scale = actualSize ? 1 : fitScale;
  const count = Object.keys(draft.text).length + Object.keys(draft.images).length + Object.keys(draft.theme).length;
  const clientName = clients?.find((c) => c.userId === clientId)?.name;

  return (
    <div className="flex h-[calc(100dvh-6.25rem)] min-h-[34rem] flex-col gap-3">
      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="bg-surface-raised border-border flex flex-wrap gap-1 rounded-full border p-1">
          {PAGES.map((p) => {
            const active = target.type === "page" && target.path === p.path;
            return (
              <button
                key={p.path}
                type="button"
                onClick={() => { setTarget({ type: "page", path: p.path, label: p.label }); setSelection(null); }}
                className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors", active ? "bg-bg text-fg shadow-sm" : "text-fg-muted hover:text-fg")}
              >
                {p.label}
              </button>
            );
          })}
          {projects.length > 0 && (
            <select
              aria-label="A project's page"
              value={target.type === "project" ? target.project.slug : ""}
              onChange={(e) => {
                const project = projects.find((p) => p.slug === e.target.value);
                if (project) { setTarget({ type: "project", project }); setSelection(null); }
              }}
              className={cn("max-w-44 cursor-pointer rounded-full bg-transparent px-3 py-1.5 text-sm font-medium", target.type === "project" ? "bg-bg text-fg shadow-sm" : "text-fg-muted")}
            >
              <option value="" disabled>A project…</option>
              {projects.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
            </select>
          )}
          {clients && (
            <button
              type="button"
              onClick={() => { setTarget({ type: "client" }); setSelection(null); }}
              className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors", isClient ? "bg-bg text-fg shadow-sm" : "text-fg-muted hover:text-fg")}
            >
              <Smartphone className="size-4" aria-hidden />Client app
            </button>
          )}
        </div>
      </div>

      {/* The preview stays put; only the side panel scrolls. */}
      <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div ref={stageRef} className={cn("bg-surface border-border relative flex min-h-0 justify-center rounded-3xl border", actualSize ? "items-start overflow-auto p-3" : "items-center overflow-hidden")}>
          {showFrame ? (
            <div style={{ width: frameW * scale, height: frameH * scale }} className="shrink-0">
              <div
                className={cn("bg-bg origin-top-left overflow-hidden shadow-xl", effectiveDevice === "phone" ? "rounded-[3.4rem] border-[12px] border-black" : "rounded-xl")}
                style={{ width: frameW, height: frameH, transform: `scale(${scale})` }}
              >
                <iframe
                  ref={frameRef}
                  key={`${src}-${effectiveDevice}-${frameKey}`}
                  title={`Preview of ${target.type === "page" ? target.label : target.type === "project" ? target.project.name : "the client app"}`}
                  src={src}
                  onLoad={isClient ? undefined : hookFrame}
                  className="size-full border-0"
                />
              </div>
            </div>
          ) : (
            <p className="text-fg-muted px-6 text-center text-sm" role={viewError ? "alert" : "status"}>{viewError || "Opening the client app…"}</p>
          )}
        </div>

        {/* Side panel */}
        <aside className="bg-surface-raised border-border flex min-h-0 flex-col overflow-hidden rounded-3xl border">
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          {!isClient && (
            <>
              <button type="button" onClick={undo} disabled={!past.length} className="text-fg-muted flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm disabled:opacity-40"><Undo2 className="size-4" aria-hidden />Undo</button>
              <button type="button" onClick={redo} disabled={!future.length} className="text-fg-muted flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm disabled:opacity-40">Redo<Redo2 className="size-4" aria-hidden /></button>
              <div className="bg-surface-raised border-border flex gap-1 rounded-full border p-1">
                <button type="button" onClick={() => setDevice("computer")} className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium", device === "computer" ? "bg-bg shadow-sm" : "text-fg-muted")}><Monitor className="size-4" aria-hidden />Computer</button>
                <button type="button" onClick={() => setDevice("phone")} className={cn("flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium", device === "phone" ? "bg-bg shadow-sm" : "text-fg-muted")}><Smartphone className="size-4" aria-hidden />Phone</button>
              </div>
              <button type="button" onClick={() => setActualSize((v) => !v)} aria-pressed={actualSize} className={cn("border-border rounded-full border px-3.5 py-2 text-sm", actualSize ? "bg-bg text-fg shadow-sm" : "text-fg-muted")}>{actualSize ? "Fit to screen" : "Actual size"}</button>
              <Link href={src} target="_blank" className="border-border text-fg flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm">Open page<ExternalLink className="size-3.5" aria-hidden /></Link>
            </>
          )}
        </div>
          {isClient ? (
            <section className="flex flex-col gap-3">
              <div>
                <h2 className="font-serif-display text-2xl">Client app</h2>
                <p className="text-fg-muted mt-1 text-sm">See the app exactly as this client sees it — their flats, plans, payments, documents and notifications.</p>
              </div>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="text-label text-fg-subtle uppercase">View as</span>
                <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="border-border-strong bg-bg rounded-xl border px-3 py-2.5 text-sm">
                  {clients?.map((c) => <option key={c.userId} value={c.userId}>{c.name} · {c.kind}</option>)}
                </select>
              </label>
              <p className="bg-surface text-fg-muted rounded-2xl p-4 text-sm">
                <span className="text-fg font-semibold">Read-only{clientName ? ` — ${clientName}` : ""}.</span> You can open any page and document. Nothing you do here is saved for the client: their notifications stay unread, documents stay unopened, and “last seen” does not change.
              </p>
            </section>
          ) : (
            <>
              <div>
                <h2 className="font-serif-display text-2xl">Click to edit</h2>
                <p className="text-fg-muted mt-1 text-sm">Click any heading, text, button or photo on the page to change it. Same wording elsewhere on the site changes with it.</p>
              </div>

              {selection?.kind === "text" && (
                <section className="flex flex-col gap-2">
                  <h3 className="text-label text-fg-subtle uppercase">Text</h3>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={Math.min(8, Math.max(3, Math.ceil(text.length / 34)))}
                    className="border-border-strong bg-bg w-full rounded-xl border p-3 text-sm"
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" onClick={applyText}>Apply</Button>
                    <Button type="button" size="sm" variant="outline" onClick={resetSelection}>Back to original</Button>
                  </div>
                </section>
              )}

              {selection?.kind === "image" && (
                <section className="flex flex-col gap-2">
                  <h3 className="text-label text-fg-subtle uppercase">Photo</h3>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selection.current} alt={selection.alt} className="border-border aspect-video w-full rounded-xl border object-cover" />
                  <label className="border-border-strong text-fg flex cursor-pointer items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium">
                    <ImagePlus className="size-4" aria-hidden />
                    {pending ? "Uploading…" : "Choose a new photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={pending} onChange={(e) => pickImage(e.target.files?.[0])} />
                  </label>
                  <Button type="button" size="sm" variant="outline" onClick={resetSelection}>Back to original</Button>
                </section>
              )}

              {target.type === "project" && (
                <section ref={bpRef} className="bg-surface flex flex-col gap-3 rounded-2xl p-4">
                  <div>
                    <h3 className="text-label text-fg-subtle uppercase">Blueprints</h3>
                    <p className="text-fg-muted mt-1 text-xs">{bp?.projectName ?? target.project.name} · changes here save straight away.</p>
                  </div>
                  {bpError && <p role="alert" className="bg-error-soft text-error rounded-lg p-2.5 text-xs">{bpError}</p>}
                  {!bp && !bpError && <p className="text-fg-muted text-sm">Loading…</p>}
                  {bp && (
                    <fieldset disabled={bpBusy} className="flex flex-col gap-3">
                      <label className="flex items-center justify-between gap-3 text-sm">
                        Show the blueprints section
                        <input type="checkbox" checked={!bp.sectionHidden} onChange={(e) => saveVisibility({ section: e.target.checked, zoom: !bp.zoomHidden })} className="size-5" />
                      </label>
                      <label className="flex items-center justify-between gap-3 text-sm">
                        Show the “Enlarge” button
                        <input type="checkbox" checked={!bp.zoomHidden} onChange={(e) => saveVisibility({ section: !bp.sectionHidden, zoom: e.target.checked })} className="size-5" />
                      </label>
                      <ul className="divide-border divide-y">
                        {bp.slots.map((slot) => (
                          <li key={slot.kind} className="flex flex-col gap-2 py-3">
                            <div className="flex items-center gap-3">
                              {slot.src ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={slot.src} alt="" className="border-border size-12 shrink-0 rounded-lg border bg-white object-contain" />
                              ) : (
                                <span className="border-border text-fg-subtle grid size-12 shrink-0 place-items-center rounded-lg border border-dashed text-xs">none</span>
                              )}
                              <span className="min-w-0 flex-1 text-sm font-medium">{slot.label}</span>
                              {slot.src && (
                                <label className="flex items-center gap-1.5 text-xs">
                                  Show
                                  <input type="checkbox" checked={!slot.hidden} onChange={(e) => saveSlot(slot.kind, slot.label, e.target.checked)} className="size-4" />
                                </label>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <label className="border-border-strong cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium">
                                {slot.src ? "Replace" : "Add"} plan
                                <input type="file" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) saveSlot(slot.kind, slot.label, true, f); e.target.value = ""; }} />
                              </label>
                              {slot.src && (
                                <button type="button" onClick={() => { if (window.confirm(`Remove the ${slot.label} plan?`)) saveSlot(slot.kind, slot.label, !slot.hidden, undefined, true); }} className="text-error rounded-full px-3 py-1.5 text-xs font-medium">Remove</button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                      <Link href="/admin/settings/blueprint-ai/control" className="text-accent text-xs font-medium underline underline-offset-4">Room buttons and more options →</Link>
                    </fieldset>
                  )}
                </section>
              )}

              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-label text-fg-subtle uppercase">Theme colours</h3>
                  <button type="button" onClick={resetTheme} className="text-fg-muted flex items-center gap-1 text-xs"><RotateCcw className="size-3" aria-hidden />Restore all defaults</button>
                </div>
                {THEME_FIELDS.map((field) => {
                  const live = draft.theme[field.variable];
                  return (
                    <label key={field.variable} className="flex items-center gap-3">
                      <input
                        type="color"
                        value={live ?? baseColours[field.variable] ?? "#000000"}
                        onChange={(e) => setColour(field.variable, e.target.value)}
                        className="border-border size-10 shrink-0 cursor-pointer rounded-lg border bg-transparent p-0.5"
                      />
                      <span className="min-w-0 flex-1 text-sm"><span className="block font-medium">{field.label}</span><span className="text-fg-muted text-xs">{field.hint}</span></span>
                      {live !== undefined && (
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); resetColour(field.variable); }}
                          className="text-fg-muted border-border flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
                        >
                          <RotateCcw className="size-3" aria-hidden />Default
                        </button>
                      )}
                    </label>
                  );
                })}
              </section>
            </>
          )}
          </div>
          <div className="border-border shrink-0 border-t p-4">
      <div className="flex flex-col gap-3">
        <p className="text-sm" role="status">
          {isClient ? <span className="text-fg-muted">Read-only view of the client app — nothing to publish here.</span>
            : message ? <span className={message.tone === "error" ? "text-error" : "text-success"}>{message.text}</span>
            : dirty ? <span className="text-fg">You have changes that are not published yet.</span>
            : <span className="text-fg-muted">{count ? `${count} change${count === 1 ? "" : "s"} live on the website.` : "Nothing changed yet."}</span>}
        </p>
        {!isClient && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={discard} disabled={!dirty || pending}>Discard</Button>
            <Button type="button" size="sm" onClick={publish} loading={pending} disabled={!dirty}>Save and publish</Button>
          </div>
        )}
      </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** The colour the site is showing right now for a theme variable (so the picker opens on the real colour), as #rrggbb. */
function defaultColour(win: Window | null | undefined, variable: string): string {
  try {
    if (!win) return "#000000";
    const probe = win.document.createElement("span");
    probe.style.color = `var(${variable})`;
    win.document.body.appendChild(probe);
    const rgb = win.getComputedStyle(probe).color;
    probe.remove();
    const m = rgb.match(/\d+/g);
    if (!m) return "#000000";
    return "#" + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
  } catch {
    return "#000000";
  }
}
