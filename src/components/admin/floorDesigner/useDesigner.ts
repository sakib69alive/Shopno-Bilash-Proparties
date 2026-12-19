"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reattach } from "@/lib/floorDesigner/geometry";
import { EMPTY_DOC, type Doc } from "@/lib/floorDesigner/types";

const STORAGE_KEY = "shopno-floor-designer-v1";
const LIMIT = 100;

function loadSaved(): Doc {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return EMPTY_DOC;
    const parsed = JSON.parse(raw) as Doc;
    return parsed?.version === 1 && Array.isArray(parsed.els) ? { ...EMPTY_DOC, ...parsed, customSymbols: parsed.customSymbols ?? [] } : EMPTY_DOC;
  } catch {
    return EMPTY_DOC;
  }
}

/**
 * The document plus undo / redo. Drags call `live()` for every pointer move (not remembered) between `begin()` and `end()`; `end()`
 * then remembers the state from before the drag as ONE undo step. Everything else uses `commit()`. The document is also kept in this
 * browser's storage after every change, so a closed tab never loses work.
 */
export function useDesigner() {
  const [doc, setDoc] = useState<Doc>(EMPTY_DOC);
  const [loaded, setLoaded] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const docRef = useRef(doc);
  const past = useRef<Doc[]>([]);
  const future = useRef<Doc[]>([]);
  const gestureBase = useRef<Doc | null>(null);
  const [, bump] = useState(0);

  useEffect(() => {
    const saved = loadSaved();
    docRef.current = saved;
    setDoc(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
        setSavedAt(Date.now());
      } catch {
        /* storage full or blocked — the Download button still works */
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [doc, loaded]);

  const set = useCallback((raw: Doc) => {
    // Doors and windows fixed to a wall always follow it.
    const els = reattach(raw.els);
    const next = els === raw.els ? raw : { ...raw, els };
    docRef.current = next;
    setDoc(next);
  }, []);

  const commit = useCallback(
    (next: Doc | ((d: Doc) => Doc)) => {
      const value = typeof next === "function" ? next(docRef.current) : next;
      if (value === docRef.current) return;
      past.current = [...past.current.slice(-(LIMIT - 1)), docRef.current];
      future.current = [];
      set(value);
      bump((n) => n + 1);
    },
    [set],
  );

  const live = useCallback((next: Doc | ((d: Doc) => Doc)) => set(typeof next === "function" ? next(docRef.current) : next), [set]);
  const begin = useCallback(() => {
    gestureBase.current = docRef.current;
  }, []);
  const end = useCallback(() => {
    const base = gestureBase.current;
    gestureBase.current = null;
    if (base && base !== docRef.current) {
      past.current = [...past.current.slice(-(LIMIT - 1)), base];
      future.current = [];
      bump((n) => n + 1);
    }
  }, []);

  const undo = useCallback(() => {
    const prev = past.current[past.current.length - 1];
    if (!prev) return;
    past.current = past.current.slice(0, -1);
    future.current = [docRef.current, ...future.current];
    set(prev);
    bump((n) => n + 1);
  }, [set]);
  const redo = useCallback(() => {
    const next = future.current[0];
    if (!next) return;
    future.current = future.current.slice(1);
    past.current = [...past.current, docRef.current];
    set(next);
    bump((n) => n + 1);
  }, [set]);

  const replace = useCallback(
    (next: Doc) => {
      past.current = [...past.current.slice(-(LIMIT - 1)), docRef.current];
      future.current = [];
      set(next);
      bump((n) => n + 1);
    },
    [set],
  );

  return { doc, docRef, loaded, savedAt, commit, live, begin, end, undo, redo, replace, canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}

export type Designer = ReturnType<typeof useDesigner>;
