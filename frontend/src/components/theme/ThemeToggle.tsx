"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "taka-theme";

type Theme = "light" | "dark";

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

/**
 * Bascule clair / sombre.
 *
 * Choix d'implémentation : pas de React Context. Le thème est une classe sur
 * <html>, posée avant l'hydratation par le script inline de `layout.tsx`
 * (évite le FOUC), et lue ici au montage. Aucun composant n'a besoin de
 * connaître le thème courant en JS : toutes les couleurs passent par les
 * variables CSS `--color-*`.
 *
 * Le thème clair reste le défaut : on ne suit pas `prefers-color-scheme`
 * tant que l'audit contraste n'a pas couvert toutes les pages (régression
 * historique documentée dans CHANTIER-DARK-MODE.md).
 */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const current: Theme = stored === "dark" ? "dark" : "light";
    setTheme(current);
    applyTheme(current);
    setMounted(true);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* mode privé : le thème vaut pour la session */
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border border-current/20 hover:bg-white/10 transition-colors ${className}`}
      aria-label={theme === "dark" ? "Activer le thème clair" : "Activer le thème sombre"}
      aria-pressed={theme === "dark"}
      data-mounted={mounted ? "true" : "false"}
    >
      {theme === "dark" ? (
        // Soleil
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        // Lune
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z" />
        </svg>
      )}
    </button>
  );
}
