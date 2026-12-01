"use client";

import { useMemo, useRef, useState } from "react";
import { Search, Trash2, Upload } from "lucide-react";
import { CATEGORIES, SYMBOLS } from "@/lib/floorDesigner/symbols";
import { symbolFromSvg } from "@/lib/floorDesigner/customSymbol";
import type { CustomSymbol } from "@/lib/floorDesigner/types";
import { cn } from "@/lib/utils";

interface Props {
  custom: CustomSymbol[];
  placing: string | null;
  onPick: (id: string) => void;
  onAddCustom: (s: CustomSymbol) => void;
  onRemoveCustom: (id: string) => void;
}

function Thumb({ w, h, markup }: { w: number; h: number; markup: string }) {
  const pad = Math.max(w, h) * 0.06;
  return (
    <svg viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`} className="h-12 w-full" preserveAspectRatio="xMidYMid meet" aria-hidden dangerouslySetInnerHTML={{ __html: markup }} />
  );
}

/** Searchable library of symbols, grouped by category, plus the user's own uploaded SVGs. Click a symbol, then click on the drawing. */
export function LibraryPanel({ custom, placing, onPick, onAddCustom, onRemoveCustom }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set(["Doors & Windows"]));
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  const matches = (name: string, extra?: string, cat?: string) => !q || `${name} ${extra ?? ""} ${cat ?? ""}`.toLowerCase().includes(q);

  const groups = useMemo(
    () =>
      CATEGORIES.map((cat) => ({ cat, items: SYMBOLS.filter((s) => s.category === cat && matches(s.name, s.keywords, s.category)) })).filter((g) => g.items.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q],
  );
  const customShown = custom.filter((c) => matches(c.name));

  async function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      if (file.size > 600 * 1024) throw new Error("Keep the SVG under 600 KB.");
      onAddCustom(symbolFromSvg(file.name, await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add that SVG.");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  const toggle = (cat: string) => setOpen((old) => {
    const next = new Set(old);
    if (next.has(cat)) next.delete(cat);
    else next.add(cat);
    return next;
  });

  const tile = (id: string, name: string, w: number, h: number, markup: string, extra?: React.ReactNode) => (
    <li key={id} className="relative">
      <button type="button" onClick={() => onPick(id)} title={`${name} — ${Math.round(w)} × ${Math.round(h)} cm`} aria-pressed={placing === id} className={cn("border-border bg-bg hover:border-accent flex w-full flex-col items-center gap-1 rounded-lg border p-1.5 text-center", placing === id && "border-accent ring-accent ring-1")}>
        <Thumb w={w} h={h} markup={markup} />
        <span className="text-[11px] leading-tight">{name}</span>
      </button>
      {extra}
    </li>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <label className="relative block">
        <span className="sr-only">Search the library</span>
        <Search aria-hidden className="text-fg-subtle absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: bed, sofa, door, fan…" className="border-border bg-bg w-full rounded-lg border py-2 pr-3 pl-9 text-sm" />
      </label>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        {groups.length === 0 && customShown.length === 0 && <p className="text-fg-muted p-2 text-sm">Nothing matches “{query}”.</p>}
        {groups.map(({ cat, items }) => {
          const isOpen = !!q || open.has(cat);
          return (
            <section key={cat} className="mb-1.5">
              <button type="button" onClick={() => toggle(cat)} aria-expanded={isOpen} className="bg-surface flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold">
                {cat}
                <span className="text-fg-subtle text-xs font-normal">{items.length}</span>
              </button>
              {isOpen && <ul className="mt-1.5 grid grid-cols-3 gap-1.5">{items.map((s) => tile(s.id, s.name, s.w, s.h, s.markup))}</ul>}
            </section>
          );
        })}

        <section className="mb-1.5">
          <div className="bg-surface flex items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold">
            My symbols
            <button type="button" onClick={() => fileRef.current?.click()} className="text-accent flex items-center gap-1 text-xs font-semibold"><Upload className="size-3.5" aria-hidden />Upload SVG</button>
          </div>
          <input ref={fileRef} type="file" accept=".svg,image/svg+xml" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
          {error && <p role="alert" className="text-error mt-1.5 text-xs">{error}</p>}
          {customShown.length === 0 ? (
            <p className="text-fg-muted p-2 text-xs">Upload your own .svg icon to keep it here. Scripts and embedded pictures are stripped for safety.</p>
          ) : (
            <ul className="mt-1.5 grid grid-cols-3 gap-1.5">
              {customShown.map((c) =>
                tile(c.id, c.name, c.w, c.h, c.markup,
                  <button type="button" aria-label={`Remove ${c.name}`} onClick={() => onRemoveCustom(c.id)} className="bg-bg text-fg-muted hover:text-error absolute top-1 right-1 grid size-5 place-items-center rounded-full"><Trash2 className="size-3" aria-hidden /></button>),
              )}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
