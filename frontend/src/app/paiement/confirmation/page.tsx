'use client';

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SiteLayout from "@/components/layout/SiteLayout";
import Link from "next/link";

interface OrderInfo {
  id: string;
  token: string | null;
  hasDigital: boolean;
  hasPhysical: boolean;
  needsInvoice?: boolean;
  email: string;
  total: number;
  items: Array<{name: string; quantity: number; type?: string}>;
  shipping?: { type: string; cost: number };
  methode?: string;
}

interface ServerOrderInfo {
  success: boolean;
  amount: number;
  email: string;
  customerName?: string;
  hasDigital: boolean;
  hasPhysical: boolean;
  needsInvoice?: boolean;
  items: Array<{name: string; quantity: number; type?: string}>;
  shipping?: { type: string; cost: number };
  sessionId: string;
  paymentStatus: string;
}

export default function ConfirmationPageWrapper() {
  return (
    <Suspense fallback={
      <SiteLayout>
        <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-taka-yellow mx-auto mb-4" />
            <h1 className="text-lg font-semibold mb-1">Vérification du paiement</h1>
            <p className="text-[var(--color-muted)]">Vérification du paiement...</p>
          </div>
        </div>
      </SiteLayout>
    }>
      <ConfirmationPage />
    </Suspense>
  );
}

function ConfirmationPage() {
  return (
    <Suspense fallback={<ConfirmationLoading />}>
      <ConfirmationContent />
    </Suspense>
  );
}

function ConfirmationLoading() {
  return (
    <SiteLayout>
      <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-taka-yellow mx-auto mb-4" />
          <p className="text-[var(--color-muted)]">Vérification du paiement...</p>
        </div>
      </div>
    </SiteLayout>
  );
}

function ConfirmationContent() {
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const status = searchParams.get("status");

  useEffect(() => {
    async function verifyServerSide() {
      if (!sessionId) return;
      try {
        const res = await fetch(`/api/verify-checkout-session?session_id=${encodeURIComponent(sessionId)}`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Échec de la vérification Stripe");
        }
        const serverOrder: ServerOrderInfo = data;
        setOrder({
          id: serverOrder.sessionId,
          token: null,
          hasDigital: serverOrder.hasDigital,
          hasPhysical: serverOrder.hasPhysical,
          needsInvoice: serverOrder.needsInvoice,
          email: serverOrder.email,
          total: serverOrder.amount,
          items: serverOrder.items,
          shipping: serverOrder.shipping,
          methode: "stripe",
        });
        localStorage.removeItem("taka-cart");
      } catch (err: unknown) {
        console.error("Erreur vérification session Stripe:", err);
        setServerError(err instanceof Error ? err.message : "Erreur inconnue");
      } finally {
        setLoading(false);
      }
    }

    if (sessionId) {
      verifyServerSide();
    } else {
      const pendingOrder = localStorage.getItem("taka-pending-order");
      if (pendingOrder) {
        try {
          const parsed = JSON.parse(pendingOrder);
          setOrder(parsed);
          localStorage.removeItem("taka-cart");
        } catch {
          // JSON corrompu, fallback silencieux
        }
      }
      setLoading(false);
    }
  }, [sessionId]);

  // Gérer le paramètre status=success sans session_id : afficher un message de
  // remerciement générique, puisque l'on n'a pas de session à vérifier.
  const isGenericSuccess = !order && status === "success" && !serverError;

  if (loading) {
    return (
      <SiteLayout>
        <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-taka-yellow mx-auto mb-4" />
            <p className="text-[var(--color-muted)]">Vérification du paiement...</p>
          </div>
        </div>
      </SiteLayout>
    );
  }

  const digitalItems = order?.items?.filter(i => i.type === "digital") || [];
  const physicalItems = order?.items?.filter(i => i.type !== "digital") || [];
  const isMixed = (order?.hasDigital && order?.hasPhysical) || (digitalItems.length > 0 && physicalItems.length > 0);

  return (
    <SiteLayout>
      <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
        <div className="text-center max-w-lg mx-auto px-4">
          {/* Icône succès */}
          <div className="w-20 h-20 rounded-full bg-taka-green/15 flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-taka-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="font-display text-3xl font-bold mb-4">Paiement confirmé !</h1>

          {serverError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
                <p className="text-sm text-red-800">{serverError}</p>
              </div>
              <p className="text-sm text-[var(--color-muted)] mt-2">
                Vous recevrez un email de confirmation sous peu avec les détails de votre commande.
              </p>
            </div>
          )}

          {isMixed && (
            <div className="bg-taka-blue/10 border border-taka-blue/30 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-3 mb-2">
                <svg className="w-5 h-5 text-taka-blue flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
                </svg>
                <p className="text-sm font-semibold">Commande mixte</p>
              </div>
              <p className="text-sm text-[var(--color-muted)]">
                Vos articles physiques seront expédiés, et vos contenus digitaux sont disponibles en téléchargement.
              </p>
            </div>
          )}

          {/* Digital — téléchargement */}
          {order?.hasDigital && (
            <div className="bg-taka-green/10 border border-taka-green/30 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-3 mb-2">
                <svg className="w-5 h-5 text-taka-green flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"/>
                </svg>
                <p className="text-sm font-semibold">Votre contenu digital est prêt</p>
              </div>
              {order.token ? (
                <div>
                  <a
                    href={`/telecharger/${order.token}`}
                    className="btn btn-primary w-full justify-center"
                  >
                    Télécharger maintenant
                  </a>
                  <p className="text-xs text-[var(--color-muted)]">Lien valable 7 jours, 3 téléchargements max.</p>
                </div>
              ) : (
                <p className="text-sm text-[var(--color-muted)]">
                  Un email avec le lien de téléchargement sera envoyé à {order.email} dès que le paiement sera finalisé.
                </p>
              )}
            </div>
          )}

          {/* Physique — livraison */}
          {order?.hasPhysical && (
            <div className="bg-taka-yellow/10 border border-taka-yellow/30 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-3 mb-2">
                <svg className="w-5 h-5 text-taka-yellow flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
                </svg>
                <p className="text-sm font-semibold">Livraison en cours de préparation</p>
              </div>
              <p className="text-sm text-[var(--color-muted)]">
                Vous recevrez un email de confirmation avec les détails de livraison à {order.email}.
              </p>
              {order.shipping && order.shipping.cost > 0 && (
                <p className="text-sm text-[var(--color-muted)] mt-2">
                  Mode : {order.shipping.type} — {order.shipping.cost.toFixed(2).replace(".", ",")} €
                </p>
              )}
            </div>
          )}

          {/* Facture complète */}
          {order?.needsInvoice && (
            <div className="bg-[var(--color-inverse)] text-taka-cream border border-taka-gray/30 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-3 mb-2">
                <svg className="w-5 h-5 text-taka-cream flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <p className="text-sm font-semibold">Facture complète</p>
              </div>
              <p className="text-sm text-[var(--color-muted)]">
                Votre facture légale sera envoyée à {order.email} sous 24h.
              </p>
            </div>
          )}

          {/* Digital sans facture — reçu simple */}
          {order?.hasDigital && !order?.needsInvoice && (
            <div className="bg-[var(--color-background)] border border-taka-gray/20 rounded-xl p-6 mb-6">
              <div className="flex items-start gap-3 mb-2">
                <svg className="w-5 h-5 text-[var(--color-foreground)] flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                </svg>
                <p className="text-sm font-semibold">Reçu d'achat</p>
              </div>
              <p className="text-sm text-[var(--color-muted)]">
                Un reçu simplifié a été envoyé à {order.email}.
              </p>
            </div>
          )}

          {/* Sans commande connue (fallback) */}
          {(isGenericSuccess || !order) && !serverError && (
            <p className="text-[var(--color-muted)] mb-8">
              Merci pour votre soutien à Taka Inside. Vous recevrez un email de confirmation sous peu avec les détails de votre commande.
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/boutique"
              className="btn btn-primary"
            >
              Retourner à la boutique
            </Link>
            <Link
              href="/"
              className="btn btn-secondary"
            >
              Retour à l'accueil
            </Link>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
