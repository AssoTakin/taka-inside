"use client";

import { cn } from "@/lib/utils";

interface RastaLineProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function RastaLine({ className, size = "md" }: RastaLineProps) {
  const height = size === "sm" ? "h-1" : size === "lg" ? "h-2.5" : "h-1.5";
  return (
    <div
      className={cn("flex w-full", height, className)}
      aria-hidden="true"
      role="presentation"
    >
      <span className="flex-1 bg-taka-red" />
      <span className="flex-1 bg-taka-yellow" />
      <span className="flex-1 bg-taka-green" />
      <span className="flex-1 bg-[var(--color-foreground)]" />
    </div>
  );
}
