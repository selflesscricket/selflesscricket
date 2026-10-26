"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Theme = "light" | "dark";
const read = (): Theme => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
// Every toggle on the page (header button, menu switch) follows the <html data-theme> attribute, so they never disagree.
const subscribe = (onChange: () => void) => {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
};

export function useTheme() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, read, () => null);
  const set = (next: Theme) => {
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("selflesscricket-theme", next);
    } catch {}
  };
  return { theme, toggle: () => set(read() === "dark" ? "light" : "dark"), set };
}

export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { theme, toggle } = useTheme();
  const label = theme === "dark" ? "Light mode" : "Dark mode";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${label.toLowerCase()}`}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full text-muted transition hover:bg-surface hover:text-fg",
        withLabel ? "h-11 px-4 text-sm font-semibold whitespace-nowrap" : "h-10 w-10",
        className,
      )}
    >
      {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      {withLabel && label}
    </button>
  );
}

/** Two-option Light / Dark switch for menus. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, set } = useTheme();
  const opt = (value: Theme, label: string, Icon: typeof Sun) => (
    <button
      type="button"
      aria-pressed={theme === value}
      onClick={() => set(value)}
      className={cn("inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold transition", theme === value ? "bg-card text-fg shadow-sm" : "text-muted")}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
  return (
    <div className={cn("flex rounded-full bg-surface p-1", className)} role="group" aria-label="Theme">
      {opt("light", "Light", Sun)}
      {opt("dark", "Dark", Moon)}
    </div>
  );
}
