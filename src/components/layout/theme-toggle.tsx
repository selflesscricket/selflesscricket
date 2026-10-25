"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("selflesscricket-theme", next);
    } catch {}
    setTheme(next);
  };
  return { theme, toggle };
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
  const { theme, toggle } = useTheme();
  const opt = (value: "light" | "dark", label: string, Icon: typeof Sun) => (
    <button
      type="button"
      aria-pressed={theme === value}
      onClick={() => theme !== value && toggle()}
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
