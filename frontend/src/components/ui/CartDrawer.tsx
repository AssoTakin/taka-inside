'use client';

import { useCart } from "@/contexts/CartContext";
import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/price";

export default function CartDrawer() {
  const { items, removeItem, updateQuantity, total, itemCount, isOpen, setIsOpen } = useCart();

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-50"
        onClick={() => setIsOpen(false)}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-[var(--color-card)] shadow-2xl z-50 flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-[var(--color-border)]">
          <h2 className="font-display text-xl font-bold">Mon Panier ({itemCount})</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-[var(--color-muted-bg)] rounded-lg transition-colors"
            aria-label="Fermer"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-[var(--color-muted-bg)] rounded-2xl mx-auto mb-4 flex items-center justify-center">
                <svg className="w-8 h-8 text-[var(--color-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <p className="text-[var(--color-muted)]">Votre panier est vide.</p>
              <button
                onClick={() => setIsOpen(false)}
                className="btn btn-ghost mt-4"
              >
                Continuer les achats
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex gap-4 bg-[var(--color-background)] rounded-xl p-4">
                <div className="w-20 h-20 rounded-lg bg-[var(--color-muted-bg)] flex-shrink-0 overflow-hidden relative">
                  {item.image ? (
                    <Image src={item.image} alt={item.name} fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[var(--color-muted)]">Image</div>
                  )}
                </div>

                <div className="flex-1">
                  <h3 className="font-display font-semibold text-sm">{item.name}</h3>
                  {item.size && (
                    <p className="text-xs text-[var(--color-muted)] mt-1">Taille : {item.size}</p>
                  )}
                  <p className="font-bold mt-1">{formatPrice(item.price)}</p>

                  <div className="flex items-center gap-3 mt-2">
                    <div className="flex items-center border border-[var(--color-border)] rounded-lg overflow-hidden">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="px-3 py-1 hover:bg-[var(--color-muted-bg)] transition-colors"
                      >-</button>
                      <span className="px-3 py-1 text-sm font-medium">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="px-3 py-1 hover:bg-[var(--color-muted-bg)] transition-colors"
                      >+</button>
                    </div>

                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-taka-red text-sm hover:underline"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[var(--color-border)] p-6 space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-[var(--color-muted)]">Sous-total</span>
              <span className="font-bold text-lg">{formatPrice(total)}</span>
            </div>
            <p className="text-xs text-[var(--color-muted)]">Frais de livraison calculés à l'étape suivante.</p>
            <button
              onClick={() => { setIsOpen(false); window.location.href = '/checkout'; }}
              className="btn btn-primary w-full justify-center"
            >
              Passer la commande
            </button>
          </div>
        )}
      </div>
    </>
  );
}
