"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark";
const KEY = "sb-admin-theme";

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({ theme: "light", toggle: () => {} });

/**
 * Light (the original look) or Dark (black & white) for the admin only. The choice is remembered in this
 * browser and put on <html> (so dialogs/sheets rendered outside the shell follow it too) for as long as the
 * admin is mounted — leaving the admin always restores the public/portal look.
 */
export function AdminThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    // Restoring the saved choice after hydration (it lives in localStorage, which the server can't read).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem(KEY) === "dark") setTheme("dark");
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.setAttribute("data-admin-theme", "dark");
    else root.removeAttribute("data-admin-theme");
    return () => root.removeAttribute("data-admin-theme");
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      localStorage.setItem(KEY, next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAdminTheme() {
  return useContext(ThemeContext);
}

export function AdminThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { theme, toggle } = useAdminTheme();
  const dark = theme === "dark";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "border-border bg-surface-raised text-fg hover:border-border-strong focus-visible:ring-accent inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border text-sm font-medium focus-visible:ring-2",
        withLabel ? "px-4" : "w-10",
        className,
      )}
    >
      {dark ? <Sun aria-hidden className="size-4" /> : <Moon aria-hidden className="size-4" />}
      {withLabel && <span>{dark ? "Light" : "Dark"}</span>}
    </button>
  );
}
