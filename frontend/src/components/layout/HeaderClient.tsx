'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCart } from '@/contexts/CartContext';

export function CartButton() {
  const { itemCount, setIsOpen } = useCart();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Afficher un contenu identique entre serveur et client pour éviter hydration mismatch
  const displayCount = mounted ? itemCount : 0;

  return (
    <button
      onClick={() => setIsOpen(true)}
      className="relative inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg hover:bg-[var(--color-card)]/10 transition-colors"
      aria-label={`Panier (${displayCount} articles)`}
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
      </svg>
      <span
        className={`absolute -top-1 -right-1 bg-taka-red text-[var(--color-inverse-foreground)] text-xs font-bold w-5 h-5 rounded-lg flex items-center justify-center transition-opacity ${
          displayCount > 0 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {displayCount > 99 ? '99+' : displayCount}
      </span>
    </button>
  );
}

export function MobileMenu({ menuItems, siteName, cta }: { menuItems: Record<string, unknown>[]; siteName?: string; cta?: { label: string; link: string } }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg hover:bg-[var(--color-card)]/10 transition-colors"
        aria-label="Menu"
        aria-expanded={mobileOpen}
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {mobileOpen ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>

      {mobileOpen && (
        <>
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            onClick={() => setMobileOpen(false)}
            className="lg:hidden fixed inset-0 top-20 z-30 bg-black/60 cursor-default"
          />
          <div className="surface-dark lg:hidden fixed left-0 right-0 top-20 z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-b-2xl bg-[var(--color-inverse)] border-t border-b border-[var(--color-border)] shadow-2xl">
          <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-1">
            {menuItems.map((item) => (
              <Link
                key={item.id as string}
                href={(item.link as string) || '/'}
                target={item.isExternal ? '_blank' : undefined}
                rel={item.isExternal ? 'noopener noreferrer' : undefined}
                className="flex items-center min-h-11 px-1 text-base font-medium text-[var(--color-inverse-foreground)]/85 hover:text-[var(--color-inverse-foreground)]"
                onClick={() => setMobileOpen(false)}
              >
                {(item.label as string) || 'Lien'}
              </Link>
            ))}
            <Link
              href={cta?.link || "/faire-un-don"}
              className="btn btn-primary text-sm text-center mt-2"
              onClick={() => setMobileOpen(false)}
            >
              {cta?.label || 'Faire un Don'}
            </Link>
          </div>
          </div>
        </>
      )}
    </>
  );
}
