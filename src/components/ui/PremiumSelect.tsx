"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PremiumOption {
  value: string;
  label: string;
}

/**
 * A select that looks the part: a quiet trigger with a small caption, a smoothly opening list with rounded rows and a champagne tick,
 * keyboard support (arrows, Home/End, Enter, Escape, type-ahead on the first letter) and an optional hidden input for a plain
 * `<form method="get">`. `tone="dark"` is for sitting on a dark, glassy panel.
 */
export function PremiumSelect({
  name,
  label,
  options,
  anyLabel,
  value: controlledValue,
  onValueChange,
  tone = "light",
  className,
}: {
  name?: string;
  label: string;
  options: PremiumOption[];
  /** The "no filter" row, e.g. "Anywhere". Picking it clears the value. */
  anyLabel?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  tone?: "light" | "dark";
  className?: string;
}) {
  const id = useId();
  const [menu, setMenu] = useState<{ above: boolean; maxHeight: number } | null>(null);
  const [localValue, setLocalValue] = useState(anyLabel === undefined ? options[0]?.value ?? "" : "");
  const value = controlledValue ?? localValue;
  const open = menu !== null;
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const rows: PremiumOption[] = anyLabel === undefined ? options : [{ value: "", label: anyLabel }, ...options];
  const current = rows.find((r) => r.value === value) ?? rows[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    const panel = list.current;
    const option = panel?.children.item(active);
    if (!open || !panel || !option) return;
    const { top, bottom } = option.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    if (top < bounds.top) panel.scrollTop += top - bounds.top;
    if (bottom > bounds.bottom) panel.scrollTop += bottom - bounds.bottom;
  }, [open, active]);

  function openMenu() {
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds || rows.length === 0) return;
    const menuHeight = Math.min(288, rows.length * 42 + 14);
    const below = window.innerHeight - bounds.bottom - 16;
    const above = bounds.top - 16;
    const openAbove = below < menuHeight && above > below;
    setActive(Math.max(0, rows.findIndex((row) => row.value === value)));
    setMenu({ above: openAbove, maxHeight: Math.min(288, openAbove ? above : below) });
  }

  function choose(i: number) {
    const option = rows[i];
    if (!option) return;
    if (controlledValue === undefined) setLocalValue(option.value);
    onValueChange?.(option.value);
    setMenu(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setMenu(null);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(rows.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(rows.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key.length === 1) {
      const i = rows.findIndex((r) => r.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  }

  const dark = tone === "dark";
  return (
    <div ref={root} className={cn("relative", className)}>
      {name && <input type="hidden" name={name} value={value} disabled={!value} />}
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-option-${active}` : undefined}
        onKeyDown={onKeyDown}
        onBlur={() => setMenu(null)}
        onClick={() => {
          if (open) setMenu(null);
          else openMenu();
        }}
        className={cn(
          "group flex h-[3.375rem] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 text-left transition-colors",
          dark
            ? "border-white/15 bg-white/[0.07] text-white hover:bg-white/[0.12] focus-visible:border-[var(--color-premium)] aria-expanded:border-[var(--color-premium)] aria-expanded:bg-white/[0.12]"
            : "border-[#d9d2c3] bg-[#fffdf8] text-[#18251c] hover:border-[#77816a] aria-expanded:border-[#64735e] aria-expanded:bg-[#f1f3eb] max-lg:[.public-site_&]:border-border-strong max-lg:[.public-site_&]:bg-surface-raised max-lg:[.public-site_&]:text-fg max-lg:[.public-site_&]:aria-expanded:bg-surface",
        )}
      >
        <span className="min-w-0">
          <span id={`${id}-label`} className={cn("block text-[0.625rem] leading-tight font-semibold tracking-[0.12em] uppercase", dark ? "text-[var(--color-premium)]" : "text-[#596353]")}>{label}</span>
          <span id={`${id}-value`} className={cn("mt-0.5 block truncate text-sm leading-tight font-semibold", dark && !value && "text-white/75")}>{current?.label}</span>
        </span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", dark ? "bg-white/10 text-white/75" : "bg-[#edefe6] text-[#435340] group-aria-expanded:bg-[#e0e7d9]")}>
          <ChevronDown aria-hidden className={cn("size-3.5 motion-safe:transition-transform motion-safe:duration-200", open && "rotate-180")} />
        </span>
      </button>

      {menu && (
        <ul
          id={`${id}-list`}
          ref={list}
          role="listbox"
          aria-label={label}
          data-lenis-prevent
          style={{ maxHeight: menu.maxHeight }}
          className={cn(
            "absolute inset-x-0 z-40 overflow-y-auto overscroll-contain rounded-xl border border-[#ddd6c7] bg-[#fffdf8] p-1.5 text-[#18251c] shadow-[0_12px_32px_rgb(17_32_24/0.18)] [color-scheme:light] max-lg:[.public-site_&]:border-border max-lg:[.public-site_&]:bg-surface-raised max-lg:[.public-site_&]:text-fg max-lg:[.public-site_&]:[color-scheme:dark]",
            menu.above ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          {rows.map((r, i) => {
            const selected = r.value === value;
            return (
              <li
                key={r.value}
                id={`${id}-option-${i}`}
                role="option"
                aria-selected={selected}
                data-active={i === active || undefined}
                onPointerEnter={() => setActive(i)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(i)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-sm leading-snug",
                  selected && "bg-[#edf1e6] font-semibold",
                  i === active && "bg-[#e4eadc]",
                )}
              >
                <span className="min-w-0 wrap-break-word">{r.label}</span>
                {selected && <Check aria-hidden className="size-4 shrink-0 text-[#42603d]" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
