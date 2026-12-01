import { ReactNode } from "react";

interface SectionRootProps {
  children: ReactNode;
  className?: string;
  id?: string;
  border?: "yellow" | "green" | "red" | "black" | null;
}

export function SectionRoot({ children, className = "", id, border }: SectionRootProps) {
  const borderClass = border ? `section-root section-border-${border}` : "";
  return (
    <section id={id} className={`${borderClass} ${className}`.trim()}>
      {children}
    </section>
  );
}

interface SectionHeaderProps {
  number?: string;
  kicker?: string;
  title: string;
  color?: "yellow" | "green" | "red" | "black";
  action?: ReactNode;
}

export function SectionHeader({ number, kicker, title, color = "black", action }: SectionHeaderProps) {
  const colorMap = {
    yellow: "text-taka-yellow",
    green: "text-taka-green",
    red: "text-taka-red",
    black: "text-taka-black",
  };

  return (
    <div className="section-header flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        {number && (
          <span className={`section-kicker ${colorMap[color]}`} aria-hidden="true">
            {number}
          </span>
        )}
        {kicker && !number && (
          <span className={`section-kicker ${colorMap[color]}`}>{kicker}</span>
        )}
        <h2 className="section-title">{title}</h2>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
