"use client";

import { cn } from "@/lib/utils";
import { ReactNode } from "react";

type SectionVariant = "cream" | "black" | "yellow" | "red" | "green" | "white";
type SectionSpacing = "sm" | "md" | "lg" | "none";
type SectionOverflow = "default" | "visible";

export interface SectionRootProps extends React.HTMLAttributes<HTMLElement> {
  children: ReactNode;
  id?: string;
  innerClassName?: string;
  variant?: SectionVariant;
  spacing?: SectionSpacing;
  overflow?: SectionOverflow;
}

const variantClasses: Record<SectionVariant, string> = {
  cream: "bg-[var(--color-background)] text-[var(--color-foreground)]",
  black: "surface-dark bg-[var(--color-inverse)] text-[var(--color-inverse-foreground)]",
  yellow: "bg-taka-yellow text-taka-black",
  red: "bg-taka-red text-[var(--color-inverse-foreground)]",
  green: "bg-taka-green text-[var(--color-inverse-foreground)]",
  white: "bg-[var(--color-card)] text-[var(--color-card-foreground)]",
};

const spacingClasses: Record<SectionSpacing, string> = {
  sm: "py-12 md:py-16",
  md: "py-16 md:py-24",
  lg: "py-20 md:py-28 lg:py-32",
  none: "",
};

const overflowClasses: Record<SectionOverflow, string> = {
  default: "overflow-hidden",
  visible: "overflow-visible",
};

export function SectionRoot({
  children,
  className,
  innerClassName,
  variant = "cream",
  spacing = "md",
  overflow = "default",
  id,
  ...props
}: SectionRootProps) {
  return (
    <section
      id={id}
      className={cn("relative w-full", variantClasses[variant], spacingClasses[spacing], overflowClasses[overflow], className)}
      {...props}
    >
      <div className={cn("max-w-7xl mx-auto px-4 sm:px-6 lg:px-8", innerClassName)}>
        {children}
      </div>
    </section>
  );
}
