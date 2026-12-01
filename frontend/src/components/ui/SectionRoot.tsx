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
  cream: "bg-taka-cream text-taka-black",
  black: "bg-taka-black text-white",
  yellow: "bg-taka-yellow text-taka-black",
  red: "bg-taka-red text-white",
  green: "bg-taka-green text-taka-black",
  white: "bg-white text-taka-black",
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
