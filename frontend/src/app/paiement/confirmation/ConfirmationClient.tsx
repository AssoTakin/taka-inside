'use client';

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

type State = "loading" | "paid" | "pending" | "failed" | "unknown";

interface PaidInfo {
  kind: "commande" | "don" | "inconnu";
  reference: string;
  orderId?: string | null;
  donId?: string | null;
  email?: string | null;
  montant?: number | null;
  methode: string;
}

/**
 * Page de retour de paiement (Stripe et FedaPay).
 *
 * Règle : le succès n'est affiché QUE si un prestataire de paiement confirme
 * l'encaissement. Aucun paramètre d'URL (`status=success`) n'est cru sur
 * parole — il était auparavant suffisant pour afficher « Paiement confirmé ».
 */
export default function ConfirmationClient() {
  return (
    <Suspense fallback={<Screen state="loading" />}>
      <ConfirmationContent />
    </Suspense>
  );
}

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const tx = searchParams.get("tx");
  const method = searchParams.get("method");
  const status = searchParams.get("status");

  const [state, setState] = useState<State>("loading");
  const [info, setInfo] = useState<PaidInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function verifyFedaPay(transactionId: string) {
      try {
        const res = await fetch(`/api/fedapay/verify?tx=${encodeURIComponent(transactionId)}`);
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok) {
          setError(data.error || "Vérification impossible auprès de FedaPay.");
          setState("unknown");
          return;
        }

        if (data.state === "paid") {
          setInfo({
            kind: data.kind === "don" ? "don" : data.kind === "commande" ? "commande" : "inconnu",
            reference: transactionId,
            orderId: data.orderId ?? null,
            donId: data.donId ?? null,
            email: data.email ?? null,
            methode: "Mobile Money (FedaPay)",
          });
          setState("paid");
          localStorage.removeItem("taka-cart");
          localStorage.removeItem("taka-pending-order");
        } else if (data.state === "failed") {
          setError(data.message || "Le paiement a été refusé ou annulé.");
          setState("failed");
        } else {
          setError(data.message || "Le paiement est en attente de confirmation de l'opérateur.");
          setState("pending");
        }
      } catch {
        if (!cancelled) {
          setError("Impossible de joindre le service de vérification.");
          setState("unknown");
        }
      }
    }

    async function verifyStripe(sid: string) {
      try {
        const res = await fetch(`/api/verify-checkout-session?session_id=${encodeURIComponent(sid)}`);
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok) {
          setError(data.error || "Vérification impossible auprès de Stripe.");
          setState("unknown");
          return;
        }

        if (!data.success) {
          setError(
            data.paymentStatus === "unpaid"
              ? "Le paiement n'a pas abouti. Aucun montant n'a été débité."
              : "Le paiement n'est pas encore confirmé."
          );
          setState(data.paymentStatus === "unpaid" ? "failed" : "pending");
          return;
        }

        setInfo({
          kind: data.isDonation ? "don" : "commande",
          reference: data.sessionId,
          orderId: null,
          donId: null,
          email: data.email || null,
          montant: typeof data.amount === "number" ? data.amount : null,
          methode: "Carte bancaire (Stripe)",
        });
        setState("paid");
        localStorage.removeItem("taka-cart");
        localStorage.removeItem("taka-pending-order");
      } catch {
        if (!cancelled) {
          setError("Impossible de joindre le service de vérification.");
          setState("unknown");
        }
      }
    }

    if (sessionId) {
      verifyStripe(sessionId);
    } else if (tx) {
      verifyFedaPay(tx);
    } else {
      // Retour sans référence de transaction : on ne peut rien affirmer.
      setState(status === "cancelled" ? "failed" : "unknown");
      setError(
        status === "cancelled"
          ? "Le paiement a été annulé."
          : "Aucune transaction à vérifier n'a été trouvée dans cette adresse."
      );
    }

    return () => {
      cancelled = true;
    };
  }, [sessionId, tx, status, method]);

  if (state === "loading") return <Screen state="loading" />;

  if (state === "failed" || state === "pending" || state === "unknown") {
    return <Screen state={state} message={error || undefined} />;
  }

  const isDonation = info?.kind === "don";

  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
      <div className="text-center max-w-lg mx-auto px-4">
        <div className="w-20 h-20 rounded-full bg-taka-green/15 flex items-center justify-center mx-auto mb-6">
          <svg className="w-10 h-10 text-taka-green" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h1 className="font-display text-3xl font-bold mb-4">
          {isDonation ? "Merci pour votre don !" : "Paiement confirmé !"}
        </h1>

        <p className="text-[var(--color-muted)] mb-6">
          {isDonation
            ? "Votre don a bien été reçu. Un e-mail de remerciement vient de vous être envoyé."
            : "Votre paiement a bien été reçu. Un e-mail de confirmation vient de vous être envoyé."}
          {info?.email ? ` (${info.email})` : ""}
        </p>

        {isDonation && info?.montant ? (
          <div className="bg-taka-yellow/10 border border-taka-yellow/30 rounded-xl p-6 mb-6">
            <p className="text-sm font-semibold mb-1">Montant du don</p>
            <p className="text-2xl font-display font-bold">
              {info.montant.toFixed(2).replace(".", ",")} €
            </p>
            <p className="text-xs text-[var(--color-muted)] mt-1">Réglé par {info.methode}</p>
          </div>
        ) : null}

        {!isDonation && info?.orderId ? (
          <div className="bg-taka-green/10 border border-taka-green/30 rounded-xl p-6 mb-6">
            <p className="text-sm font-semibold mb-1">Votre commande</p>
            <p className="text-sm text-[var(--color-muted)] mb-3">
              Retrouvez le détail, votre facture et vos liens de téléchargement.
            </p>
            <Link href={`/commande/${info.orderId}`} className="btn btn-primary w-full justify-center">
              Voir ma commande
            </Link>
          </div>
        ) : null}

        {isDonation && info?.donId ? (
          <p className="text-xs text-[var(--color-muted)] mb-6">
            Référence de votre don : {String(info.donId)}
          </p>
        ) : null}

        <p className="text-xs text-[var(--color-muted)] mb-8">
          Conservez l'e-mail reçu : il vaut reçu et vous sera demandé pour toute question.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href={isDonation ? "/projets" : "/boutique"} className="btn btn-primary">
            {isDonation ? "Découvrir nos projets" : "Retourner à la boutique"}
          </Link>
          <Link href="/" className="btn btn-secondary">
            Retour à l'accueil
          </Link>
        </div>
      </div>
    </div>
  );
}

function Screen({ state, message }: { state: State; message?: string }) {
  const loading = state === "loading";

  const config: Record<Exclude<State, "loading" | "paid">, { title: string; fallback: string; tone: string }> = {
    pending: {
      title: "Paiement en cours de confirmation",
      fallback:
        "Votre opérateur mobile money n'a pas encore confirmé la transaction. Cette page se met à jour toute seule ; vous recevrez aussi un e-mail dès validation.",
      tone: "bg-taka-yellow/10 border-taka-yellow/30",
    },
    failed: {
      title: "Paiement non abouti",
      fallback: "Aucun montant n'a été débité. Vous pouvez réessayer ou choisir un autre moyen de paiement.",
      tone: "bg-red-50 border-red-200",
    },
    unknown: {
      title: "Aucun paiement à confirmer",
      fallback: "Cette page s'affiche après un paiement. Aucune transaction n'a été trouvée.",
      tone: "bg-[var(--color-background)] border-taka-gray/20",
    },
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-taka-yellow mx-auto mb-4" />
          <p className="text-[var(--color-muted)]">Vérification du paiement…</p>
        </div>
      </div>
    );
  }

  const cfg = config[state as Exclude<State, "loading" | "paid">];

  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[var(--color-background)] py-16">
      <div className="text-center max-w-lg mx-auto px-4">
        <h1 className="font-display text-2xl font-bold mb-4">{cfg.title}</h1>
        <div className={`border rounded-xl p-6 mb-8 ${cfg.tone}`}>
          <p className="text-sm">{message || cfg.fallback}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/faire-un-don" className="btn btn-primary">
            Faire un don
          </Link>
          <Link href="/boutique" className="btn btn-secondary">
            Aller à la boutique
          </Link>
        </div>
      </div>
    </div>
  );
}
