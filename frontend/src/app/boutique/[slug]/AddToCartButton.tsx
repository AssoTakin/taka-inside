'use client';

import { useState } from "react";
import { useCart } from "@/contexts/CartContext";
import { formatPrice } from "@/lib/price";

interface Product {
  id: number;
  documentId: string;
  nom: string;
  prix: number;
  type: string;
  image: string | null;
  slug: string;
  description: string;
}

export default function AddToCartButton({ product }: { product: Product }) {
  const { addItem, setIsOpen } = useCart();
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    addItem({
      id: product.id.toString(),
      name: product.nom,
      price: product.prix,
      quantity: 1,
      image: product.image || undefined,
      productType: product.type === "digital" || product.type === "album" || product.type === "single" ? product.type : undefined,
    });
    setAdded(true);
    setTimeout(() => {
      setIsOpen(true);
      setAdded(false);
    }, 500);
  };

  return (
    <button
      onClick={handleAdd}
      className={`btn w-full md:w-auto min-w-[240px] h-16 justify-center ${
        added
          ? "bg-taka-green text-[var(--color-inverse-foreground)]"
          : "btn-primary"
      }`}
    >
      {added ? (
        <span className="inline-flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/>
          </svg>
          Ajouté !
        </span>
      ) : (
        <span className="flex flex-col items-center justify-center">
          <span className="block leading-tight">Ajouter au panier</span>
          <span className="block leading-tight">— {formatPrice(product.prix)}</span>
        </span>
      )}
    </button>
  );
}
