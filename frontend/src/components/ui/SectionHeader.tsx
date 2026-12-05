"use client";

import { cn } from "@/lib/utils";
import { RastaLine } from "./RastaLine";

type HeaderAlign = "left" | "center" | "right";
type HeaderAccent = "yellow" | "red" | "green" | "black" | "white";
type EyebrowVariant = "default" | "red" | "green" | "onDark" | "onYellow" | "onRed";
type TitleSize = "sm" | "md" | "lg" | "xl";
type DescriptionSize = "sm" | "md" | "lg";
type DescriptionMuted = "default" | "strong" | "subtle";

export interface SectionHeaderProps {
  className?: string;
  align?: HeaderAlign;
  accent?: HeaderAccent;
  eyebrow?: string;
  eyebrowVariant?: EyebrowVariant;
  title: React.ReactNode;
  accentWord?: string;
  description?: React.ReactNode;
  cta?: React.ReactNode;
  titleSize?: TitleSize;
  /** Niveau sémantique du titre : h2 dans une section, h1 pour un hero de page. */
  as?: "h1" | "h2";
  /** Filet signature sous le titre. */
  rule?: boolean;
  /** Place les CTA sous la description (hero de page) au lieu de les aligner à droite. */
  ctaBelow?: boolean;
  descriptionSize?: DescriptionSize;
  descriptionMuted?: DescriptionMuted;
  "aria-label"?: string;
  role?: string;
}

const alignClasses: Record<HeaderAlign, string> = {
  left: "items-start text-left",
  center: "items-center text-center",
  right: "items-end text-right",
};

const accentWordClasses: Record<HeaderAccent, string> = {
  yellow: "text-taka-yellow",
  red: "text-taka-red",
  green: "text-taka-green",
  black: "text-[var(--color-foreground)]",
  white: "text-[var(--color-inverse-foreground)]",
};

const eyebrowClasses: Record<EyebrowVariant, string> = {
  default: "bg-taka-yellow/15 text-taka-yellow",
  onDark: "bg-[var(--color-card)]/10 text-[var(--color-inverse-foreground)]",
  onYellow: "bg-[var(--color-inverse)]/10 text-taka-black",
  onRed: "bg-[var(--color-card)]/15 text-[var(--color-inverse-foreground)]",
  red: "bg-taka-red/15 text-taka-red",
  green: "bg-taka-green/15 text-taka-green",
};

const titleSizeClasses: Record<TitleSize, string> = {
  sm: "text-2xl md:text-3xl",
  md: "text-3xl md:text-4xl",
  lg: "text-4xl md:text-5xl lg:text-6xl",
  xl: "text-5xl md:text-6xl lg:text-7xl",
};

const descriptionSizeClasses: Record<DescriptionSize, string> = {
  sm: "text-base",
  md: "text-lg md:text-xl",
  lg: "text-xl md:text-2xl",
};

const descriptionMutedClasses: Record<DescriptionMuted, string> = {
  default: "opacity-80",
  strong: "opacity-100",
  subtle: "opacity-60",
};

export function SectionHeader({
  className,
  align = "left",
  accent = "yellow",
  eyebrow,
  eyebrowVariant = "default",
  title,
  accentWord,
  description,
  cta,
  titleSize = "md",
  as: TitleTag = "h2",
  rule = false,
  ctaBelow = false,
  descriptionSize = "md",
  descriptionMuted = "default",
  "aria-label": ariaLabel,
  role,
}: SectionHeaderProps) {
  const renderTitle = () => {
    if (!accentWord || typeof title !== "string") return title;
    const index = title.toLowerCase().indexOf(accentWord.toLowerCase());
    if (index === -1) return title;
    const before = title.slice(0, index);
    const word = title.slice(index, index + accentWord.length);
    const after = title.slice(index + accentWord.length);
    return (
      <>
        {before}
        <span className={accentWordClasses[accent]}>{word}</span>
        {after}
      </>
    );
  };

  return (
    <div
      aria-label={ariaLabel}
      role={role}
      className={cn(
        ctaBelow
          ? "flex flex-col gap-6 mb-8 md:mb-12"
          : "flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8 md:mb-12",
        alignClasses[align],
        className
      )}
    >
      <div className={cn(align === "center" && "flex flex-col items-center")}>
        {eyebrow && (
          <span
            className={cn(
              "inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold tracking-wide uppercase mb-3",
              eyebrowClasses[eyebrowVariant]
            )}
          >
            {eyebrow}
          </span>
        )}
        <TitleTag className={cn("font-display font-bold leading-[1.05] tracking-tight", titleSizeClasses[titleSize])}>
          {renderTitle()}
        </TitleTag>
        {rule && <RastaLine size="sm" className="mt-5 w-24 rounded-full overflow-hidden" />}
        {description && (
          typeof description === "string" ? (
            <p
              className={cn(
                "max-w-2xl leading-relaxed mt-3",
                descriptionSizeClasses[descriptionSize],
                descriptionMutedClasses[descriptionMuted]
              )}
            >
              {description}
            </p>
          ) : (
            <div
              className={cn(
                "max-w-2xl leading-relaxed mt-3",
                descriptionSizeClasses[descriptionSize],
                descriptionMutedClasses[descriptionMuted]
              )}
            >
              {description}
            </div>
          )
        )}
        {ctaBelow && cta && <div className="mt-6">{cta}</div>}
      </div>
      {!ctaBelow && cta && <div className="flex-shrink-0">{cta}</div>}
    </div>
  );
}
