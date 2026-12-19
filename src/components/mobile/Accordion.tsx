"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  /** Ids open on first render. */
  defaultOpen?: string[];
  /** Allow several items open at once; default is one at a time. */
  multiple?: boolean;
  /** "card" gives each item its own rounded surface; "plain" is a hairline-divided list. */
  variant?: "plain" | "card";
  className?: string;
}

/** Tap-to-expand rows. Collapsed content is `inert`, so its links can't be tabbed to while hidden. */
export function Accordion({ items, defaultOpen = [], multiple = false, variant = "plain", className }: AccordionProps) {
  const baseId = useId();
  const [open, setOpen] = useState<string[]>(defaultOpen);

  function toggle(id: string) {
    setOpen((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      return multiple ? [...current, id] : [id];
    });
  }

  return (
    <div className={cn(variant === "card" ? "flex flex-col gap-2.5" : "divide-border divide-y", className)}>
      {items.map((item, index) => {
        const isOpen = open.includes(item.id);
        const buttonId = `${baseId}-${item.id}-button`;
        const panelId = `${baseId}-${item.id}-panel`;
        return (
          <div
            key={item.id}
            className={cn(
              variant === "card" &&
                "bg-surface-raised border-border relative overflow-hidden rounded-[var(--m-radius-card)] border pr-3.5 pl-4 shadow-[0_1px_2px_rgba(28,27,25,0.04)] transition-[border-color,box-shadow] duration-300",
              variant === "card" && isOpen && "border-premium/60 shadow-[0_10px_28px_-14px_rgba(31,61,51,0.35)]",
            )}
          >
            {variant === "card" && (
              <span
                aria-hidden
                className={cn(
                  "from-premium to-accent absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b transition-opacity duration-300",
                  isOpen ? "opacity-100" : "opacity-0",
                )}
              />
            )}
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className={cn("flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left", variant === "card" && "min-h-[3.5rem]")}
              >
                {variant === "card" && (
                  <span
                    aria-hidden
                    className={cn(
                      "font-serif-display w-6 shrink-0 text-lg tabular-nums transition-colors duration-300",
                      isOpen ? "text-premium" : "text-fg-subtle/70",
                    )}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                )}
                <span className="text-h4 min-w-0 flex-1">{item.title}</span>
                {variant === "card" ? (
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                      isOpen ? "border-accent bg-accent text-accent-foreground" : "border-border text-fg-subtle",
                    )}
                  >
                    <ChevronDown className={cn("size-4 transition-transform duration-300 ease-[var(--ease-standard)]", isOpen && "rotate-180")} />
                  </span>
                ) : (
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "text-fg-subtle size-5 shrink-0 transition-transform duration-200 ease-[var(--ease-standard)]",
                      isOpen && "rotate-180",
                    )}
                  />
                )}
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!isOpen || undefined}
              className={cn(
                "grid transition-[grid-template-rows] duration-[250ms] ease-[var(--ease-standard)]",
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <div className={cn("pb-4", variant === "card" && "border-border/70 ml-9 border-t pt-3")}>{item.content}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
