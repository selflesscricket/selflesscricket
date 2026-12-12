import Link from "@/components/ui/site-link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-brand text-brand-fg shadow-[0_6px_20px_-8px_var(--brand)] hover:brightness-110 active:brightness-95",
  secondary: "bg-card text-fg border border-border hover:border-fg/25 hover:bg-surface",
  ghost: "text-fg hover:bg-surface",
  danger: "bg-danger text-white hover:brightness-110",
  link: "text-brand-text underline-offset-4 hover:underline px-0",
  glass: "bg-white/10 text-white backdrop-blur border border-white/15 hover:bg-white/20",
} as const;

const sizes = {
  sm: "h-8 px-3.5 text-[0.8rem] gap-1.5",
  md: "h-10 px-5 text-sm gap-2",
  lg: "h-12 px-6 text-[0.95rem] gap-2",
  icon: "h-10 w-10 justify-center",
} as const;

export type ButtonStyle = { variant?: keyof typeof variants; size?: keyof typeof sizes };

export function buttonClass({ variant = "primary", size = "md" }: ButtonStyle = {}, className?: string) {
  return cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & ButtonStyle) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}
