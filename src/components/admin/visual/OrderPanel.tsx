"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { getProjectOrder, getPropertyOrder, savePropertyOrder, saveProjectOrder, type OrderItem } from "@/features/siteEdits/orderActions";

interface Props {
  projects: { id: string; slug: string; name: string }[];
  /** Which list to open on — follows the page being previewed. */
  initial?: "projects" | "properties";
  initialSlug?: string;
  /** Called after an order is saved so the preview can reload and show it. */
  onSaved: () => void;
}

/**
 * "Order on the website": drag a project (or one of its properties) up or down with the mouse — the first one in the
 * list is shown first on the site. Arrow buttons do the same for touch screens. Saves the moment you drop it.
 */
export function OrderPanel({ projects, onSaved, initial = "projects", initialSlug }: Props) {
  const [what, setWhat] = useState<"projects" | "properties">(initial);
  const [slug, setSlug] = useState(projects.some((p) => p.slug === initialSlug) ? initialSlug! : projects[0]?.slug ?? "");
  const [items, setItems] = useState<OrderItem[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const itemsRef = useRef<OrderItem[] | null>(null);
  // A ref as well as state: the drop can arrive before React has re-rendered with the new state.
  const dragRef = useRef<string | null>(null);
  itemsRef.current = items;

  const load = useCallback(async () => {
    setItems(null);
    setError("");
    try {
      setItems(what === "projects" ? await getProjectOrder() : slug ? await getPropertyOrder(slug) : []);
    } catch {
      setError("Couldn't load the list.");
    }
  }, [what, slug]);
  useEffect(() => void load(), [load]);

  async function commit(next: OrderItem[]) {
    const before = itemsRef.current;
    setItems(next);
    setSaving(true);
    setError("");
    const ids = next.map((i) => i.id);
    const result = what === "projects" ? await saveProjectOrder(ids) : await savePropertyOrder(slug, ids);
    setSaving(false);
    if (result.error) {
      setError(result.error);
      setItems(before);
      return;
    }
    setSavedNote(true);
    window.setTimeout(() => setSavedNote(false), 2000);
    onSaved();
  }

  function move(id: string, to: number) {
    const list = itemsRef.current;
    if (!list) return;
    const from = list.findIndex((i) => i.id === id);
    if (from < 0 || to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    void commit(next);
  }

  function drop(targetId: string) {
    const list = itemsRef.current;
    const from = dragRef.current;
    if (!list || !from || from === targetId) return;
    move(from, list.findIndex((i) => i.id === targetId));
  }

  return (
    <section className="bg-surface flex flex-col gap-3 rounded-2xl p-4">
      <div>
        <h3 className="text-label text-fg-subtle uppercase">Order on the website</h3>
        <p className="text-fg-muted mt-1 text-xs">Drag with the mouse (or use the arrows) — the top one is shown first. Saves as soon as you let go.</p>
      </div>

      <div className="bg-surface-raised border-border flex gap-1 rounded-full border p-1">
        {(["projects", "properties"] as const).map((w) => (
          <button key={w} type="button" onClick={() => setWhat(w)} className={cn("flex-1 rounded-full px-3 py-1.5 text-sm font-medium", what === w ? "bg-bg shadow-sm" : "text-fg-muted")}>
            {w === "projects" ? "Projects" : "Properties"}
          </button>
        ))}
      </div>

      {what === "properties" && (
        <select aria-label="Project" value={slug} onChange={(e) => setSlug(e.target.value)} className="border-border-strong bg-bg rounded-xl border px-3 py-2.5 text-sm">
          {projects.map((p) => <option key={p.id} value={p.slug}>{p.name}</option>)}
        </select>
      )}

      {error && <p role="alert" className="bg-error-soft text-error rounded-lg p-2.5 text-xs">{error}</p>}
      {!items && !error && <p className="text-fg-muted text-sm">Loading…</p>}
      {items && items.length === 0 && <p className="text-fg-muted text-sm">{what === "projects" ? "No projects yet." : "This project has no properties yet."}</p>}

      {items && items.length > 0 && (
        <ol className="flex flex-col gap-1.5" onDragOver={(e) => e.preventDefault()}>
          {items.map((item, index) => (
            <li
              key={item.id}
              draggable={!saving}
              onDragStart={(e) => {
                dragRef.current = item.id;
                setDragId(item.id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", item.id);
              }}
              onDragEnter={() => setOverId(item.id)}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
              onDrop={(e) => { e.preventDefault(); drop(item.id); dragRef.current = null; setDragId(null); setOverId(null); }}
              onDragEnd={() => { dragRef.current = null; setDragId(null); setOverId(null); }}
              className={cn(
                "bg-surface-raised border-border flex items-center gap-2 rounded-xl border px-2 py-2 text-sm select-none",
                dragId === item.id && "opacity-40",
                overId === item.id && dragId && dragId !== item.id && "border-accent ring-accent ring-1",
              )}
            >
              <span className="text-fg-subtle cursor-grab touch-none active:cursor-grabbing" aria-hidden><GripVertical className="size-4" /></span>
              <span className="text-fg-subtle w-5 shrink-0 text-center text-xs tabular-nums">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.label}</span>
                {item.sub && <span className="text-fg-muted block truncate text-xs">{item.sub}</span>}
              </span>
              <button type="button" aria-label={`Move ${item.label} up`} disabled={saving || index === 0} onClick={() => move(item.id, index - 1)} className="text-fg-muted flex size-8 items-center justify-center rounded-full disabled:opacity-30"><ArrowUp className="size-4" aria-hidden /></button>
              <button type="button" aria-label={`Move ${item.label} down`} disabled={saving || index === items.length - 1} onClick={() => move(item.id, index + 1)} className="text-fg-muted flex size-8 items-center justify-center rounded-full disabled:opacity-30"><ArrowDown className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ol>
      )}
      <p className="text-success h-4 text-xs" role="status">{saving ? "Saving…" : savedNote ? "Saved — the website now shows this order." : ""}</p>
    </section>
  );
}
