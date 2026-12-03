"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface AnimatedButtonProps {
  href?: string;
  onClick?: () => void;
  children: ReactNode;
  variant?: "primary" | "secondary" | "outline" | "white";
  size?: "sm" | "md" | "lg";
  className?: string;
  ariaLabel?: string;
  type?: "button" | "submit" | "reset";
}

const base = "relative inline-flex items-center justify-center font-display font-bold rounded-[var(--radius-md)] transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]";

const variants = {
  primary: "bg-[var(--color-accent)] text-[var(--color-primary-foreground)] hover:bg-[var(--color-accent-hover)] shadow-sm hover:shadow-md",
  secondary: "bg-[var(--color-primary)] text-[var(--color-primary-foreground)] hover:opacity-90",
  outline: "border-2 border-current text-[var(--color-foreground)] hover:bg-[var(--color-inverse)] hover:text-[var(--color-inverse-foreground)]",
  white: "bg-[var(--color-card)] text-[var(--color-card-foreground)] hover:bg-[var(--color-muted-bg)]",
};

const sizes = {
  sm: "px-4 py-2 text-sm",
  md: "px-6 py-3 text-sm",
  lg: "px-8 py-4 text-base",
};

export function AnimatedButton({
  href,
  onClick,
  children,
  variant = "primary",
  size = "md",
  className,
  ariaLabel,
  type = "button",
}: AnimatedButtonProps) {
  const classes = cn(base, variants[variant], sizes[size], className);

  if (href) {
    return (
      <Link href={href} className={classes} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} className={classes} aria-label={ariaLabel}>
      {children}
    </button>
  );
}
