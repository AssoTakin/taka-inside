"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FALLBACK_DON_AMOUNTS, groupDonAmounts, type DonFrequency } from "@/lib/don-amounts";

type Frequency = DonFrequency;

interface ApiMethod {
  name?: string;
  displayName?: string | null;
  description?: string | null;
  isActive?: boolean;
  displayOrder?: number;
}

interface Method extends ApiMethod {
  code: "stripe" | "fedapay";
}

/** Repli si Strapi (don-configs) est indisponible : jamais de formulaire sans montant. */
const FALLBACK_AMOUNTS = FALLBACK_DON_AMOUNTS;

const METHOD_FALLBACK: Record<string, { label: string; description: string }> = {
  stripe: {
    label: "Carte Bancaire (SSL 256-bit)",
    description:
      "Vous allez être redirigé vers Stripe pour finaliser votre don en toute sécurité.",
  },
  fedapay: {
    label: "Mobile Money (MTN, Moov)",
    description:
      "Vous allez être redirigé vers FedaPay pour payer par Mobile Money.",
  },
};

function mapCode(name: string | undefined): Method["code"] | null {
  const n = (name || "").toLowerCase();
  if (n.includes("mobile") || n.includes("fedapay") || n.includes("momo")) return "fedapay";
  if (n.includes("stripe") || n.includes("carte") || n.includes("card")) return "stripe";
  // PayPal et tout fournisseur non branché sont ignorés : pas de bouton mort.
  return null;
}

function formatEuro(value: number): string {
  return `${value.toFixed(2).replace(".", ",")} €`;
}

export default function DonationForm({
  initialAmounts = FALLBACK_DON_AMOUNTS,
}: {
  initialAmounts?: Record<Frequency, number[]>;
}) {
  const [frequency, setFrequency] = useState<Frequency>("one-time");
  const [amounts, setAmounts] = useState<Record<Frequency, number[]>>(initialAmounts);
  const [amount, setAmount] = useState(initialAmounts["one-time"][0] ?? FALLBACK_AMOUNTS["one-time"][0]);
  const [customAmount, setCustomAmount] = useState("");
  const [method, setMethod] = useState<string | null>(null);
  const [methods, setMethods] = useState<Method[]>([]);
  const [methodsState, setMethodsState] = useState<"loading" | "ready" | "error">("loading");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [donor, setDonor] = useState({
    prenom: "",
    nom: "",
    email: "",
    telephone: "",
    adresse: "",
    codePostal: "",
    ville: "",
    pays: "BJ",
    message: "",
    newsletter: false,
  });
  const customRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  const finalAmount = customAmount ? Number.parseFloat(customAmount) || 0 : amount;

  const loadMethods = useCallback(async () => {
    const id = ++requestId.current;
    setMethodsState("loading");
    setError(null);

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const res = await fetch("/api/payment-methods", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const list: Method[] = (Array.isArray(data?.data) ? data.data : [])
          .map((item: ApiMethod) => ({ ...item, code: mapCode(item.name) }))
          .filter((item: Method | { code: null }): item is Method => item.code !== null && (item as Method).isActive !== false)
          .sort((a: Method, b: Method) => (a.displayOrder || 0) - (b.displayOrder || 0));

        if (id !== requestId.current) return;
        setMethods(list);
        setMethodsState("ready");
        setMethod((current) => current && list.some((m) => m.code === current) ? current : list[0]?.code ?? null);
        return;
      } catch {
        if (attempt === 2) {
          if (id !== requestId.current) return;
          setMethods([]);
          setMethodsState("error");
          setError("Impossible de charger les moyens de paiement.");
          return;
        }
      } finally {
        clearTimeout(timer);
      }
    }
  }, []);

  useEffect(() => {
    void loadMethods();
  }, [loadMethods]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    let alive = true;

    (async () => {
      try {
        const res = await fetch("/api/don-configs", { signal: controller.signal, cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();

        const next = groupDonAmounts(payload);
        if (!alive) return;
        setAmounts(next);
        setAmount((current) => (next["one-time"].includes(current) ? current : next["one-time"][0]));
      } catch {
        /* repli silencieux : la grille par défaut reste affichée */
      } finally {
        clearTimeout(timer);
      }
    })();

    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("status") === "cancelled") setCancelled(true);
  }, []);

  // Don mensuel = abonnement Stripe uniquement : FedaPay n'encaisse que des
  // paiements unitaires, un « don mensuel » mobile money ne serait jamais prélevé.
  const visibleMethods = useMemo(
    () => (frequency === "monthly" ? methods.filter((m) => m.code !== "fedapay") : methods),
    [methods, frequency]
  );

  const currentMethod = useMemo(
    () => visibleMethods.find((m) => m.code === method),
    [visibleMethods, method]
  );

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(donor.email.trim());
  const identityComplete = emailValid && donor.nom.trim().length > 1;

  async function handlePayment() {
    if (finalAmount <= 0 || !method || loading) return;
    if (!identityComplete) {
      setError("Indiquez votre nom et une adresse e-mail valide : ils sont nécessaires pour votre reçu.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const endpoint =
        method === "stripe" ? "/api/create-checkout-session" : "/api/fedapay/create-transaction";
      const customer = {
        prenom: donor.prenom.trim(),
        nom: donor.nom.trim(),
        email: donor.email.trim(),
        telephone: donor.telephone.trim(),
        adresse: donor.adresse.trim(),
        // Deux graphies : Stripe lit `code_postal`, FedaPay `codePostal`.
        code_postal: donor.codePostal.trim(),
        codePostal: donor.codePostal.trim(),
        ville: donor.ville.trim(),
        pays: donor.pays,
        newsletter: donor.newsletter,
      };
      const body =
        method === "stripe"
          ? {
              amount: finalAmount,
              frequency,
              customer,
              message: donor.message.trim(),
              successUrl: `${window.location.origin}/paiement/confirmation?status=success&session_id={CHECKOUT_SESSION_ID}`,
              cancelUrl: `${window.location.origin}/faire-un-don?status=cancelled`,
            }
          : {
              amount: finalAmount,
              currency: "EUR",
              customer,
              donation: {
                frequency: frequency === "monthly" ? "monthly" : "once",
                message: donor.message.trim(),
                newsletter: donor.newsletter,
              },
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Le paiement n'a pas pu être initialisé.");
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de paiement.");
      setLoading(false);
    }
  }

  function selectFrequency(next: Frequency) {
    setFrequency(next);
    setCustomAmount("");
    setAmount(amounts[next][0] ?? 0);
    // Le don mensuel n'accepte que la carte : on ne laisse pas un moyen de
    // paiement sélectionné qui deviendrait invalide.
    if (next === "monthly" && method === "fedapay") setMethod(null);
  }

  return (
    <div className="max-w-4xl mx-auto">
      {cancelled && (
        <div
          role="status"
          className="mb-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 text-sm"
        >
          Votre don a été annulé. Vous pouvez recommencer quand vous le souhaitez.
        </div>
      )}

      <div className="flex justify-center mb-8">
        <div
          role="tablist"
          aria-label="Fréquence du don"
          className="inline-flex rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-1"
        >
          {(
            [
              ["one-time", "Don ponctuel"],
              ["monthly", "Don mensuel"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={frequency === value}
              aria-controls="don-form"
              onClick={() => selectFrequency(value)}
              className={`min-h-11 rounded-lg px-6 text-sm font-semibold transition-colors ${
                frequency === value
                  ? "bg-[var(--color-inverse)] text-[var(--color-inverse-foreground)]"
                  : "text-[var(--color-muted)] hover:text-[var(--color-foreground)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div id="don-form" role="tabpanel" className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border-2 border-[var(--color-border)] bg-[var(--color-card)] p-6">
          <h2 className="font-display text-xl font-bold mb-4">
            {frequency === "one-time" ? "Don ponctuel" : "Don mensuel"}
          </h2>

          {/* Grille des montants rendue côté serveur : visible dès le premier affichage. */}
          <div id="amount-grid" className="grid grid-cols-3 gap-2 mb-4">
            {amounts[frequency].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={!customAmount && amount === value}
                onClick={() => {
                  setAmount(value);
                  setCustomAmount("");
                }}
                className={`amount-btn min-h-11 rounded-xl border-2 px-3 text-sm font-semibold transition-colors ${
                  !customAmount && amount === value
                    ? "selected border-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]"
                    : "border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-success)]"
                }`}
              >
                {value} €
              </button>
            ))}
            <button
              type="button"
              aria-pressed={Boolean(customAmount)}
              onClick={() => {
                setCustomAmount(customAmount || " ");
                setAmount(0);
                requestAnimationFrame(() => customRef.current?.focus());
              }}
              className={`amount-btn min-h-11 rounded-xl border-2 px-3 text-sm font-semibold transition-colors ${
                customAmount
                  ? "border-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]"
                  : "border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-success)]"
              }`}
            >
              Autre
            </button>
          </div>

          <div className={customAmount ? "mb-4" : "hidden"}>
            <label htmlFor="custom-amount" className="block text-sm font-semibold mb-1">
              Montant personnalisé (EUR)
            </label>
            <input
              ref={customRef}
              id="custom-amount"
              type="number"
              inputMode="decimal"
              min={1}
              step="0.01"
              placeholder="Entrez un montant"
              value={customAmount.trim()}
              onChange={(event) => setCustomAmount(event.target.value)}
              className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
            />
          </div>

          <div className="rounded-xl bg-[var(--color-muted-bg)] p-4 mb-4">
            <p className="text-sm text-[var(--color-muted)]">Montant sélectionné :</p>
            <p id="amount-display" className="text-2xl font-bold">{formatEuro(finalAmount)}</p>
          </div>

          <p className="text-sm font-semibold mb-3">Vos coordonnées :</p>
          <div className="grid gap-3 sm:grid-cols-2 mb-4">
            <div>
              <label htmlFor="don-prenom" className="block text-sm mb-1">Prénom</label>
              <input
                id="don-prenom"
                type="text"
                autoComplete="given-name"
                value={donor.prenom}
                onChange={(e) => setDonor({ ...donor, prenom: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <div>
              <label htmlFor="don-nom" className="block text-sm mb-1">Nom *</label>
              <input
                id="don-nom"
                type="text"
                required
                autoComplete="family-name"
                value={donor.nom}
                onChange={(e) => setDonor({ ...donor, nom: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="don-email" className="block text-sm mb-1">E-mail *</label>
              <input
                id="don-email"
                type="email"
                required
                autoComplete="email"
                value={donor.email}
                onChange={(e) => setDonor({ ...donor, email: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
              <p className="text-xs text-[var(--color-muted)] mt-1">
                Sert à vous envoyer le reçu et le remerciement. Jamais revendu.
              </p>
            </div>
            <div>
              <label htmlFor="don-tel" className="block text-sm mb-1">Téléphone</label>
              <input
                id="don-tel"
                type="tel"
                autoComplete="tel"
                placeholder="+229…"
                value={donor.telephone}
                onChange={(e) => setDonor({ ...donor, telephone: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <div>
              <label htmlFor="don-pays" className="block text-sm mb-1">Pays</label>
              <select
                id="don-pays"
                value={donor.pays}
                onChange={(e) => setDonor({ ...donor, pays: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              >
                <option value="BJ">Bénin</option>
                <option value="TG">Togo</option>
                <option value="CI">Côte d&apos;Ivoire</option>
                <option value="FR">France</option>
                <option value="BE">Belgique</option>
                <option value="CA">Canada</option>
                <option value="US">États-Unis</option>
                <option value="OT">Autre</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="don-adresse" className="block text-sm mb-1">
                Adresse postale <span className="text-[var(--color-muted)]">(pour votre reçu fiscal)</span>
              </label>
              <input
                id="don-adresse"
                autoComplete="address-line1"
                placeholder="Numéro et rue"
                value={donor.adresse}
                onChange={(e) => setDonor({ ...donor, adresse: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <div>
              <label htmlFor="don-cp" className="block text-sm mb-1">Code postal</label>
              <input
                id="don-cp"
                autoComplete="postal-code"
                value={donor.codePostal}
                onChange={(e) => setDonor({ ...donor, codePostal: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <div>
              <label htmlFor="don-ville" className="block text-sm mb-1">Ville</label>
              <input
                id="don-ville"
                autoComplete="address-level2"
                value={donor.ville}
                onChange={(e) => setDonor({ ...donor, ville: e.target.value })}
                className="w-full min-h-11 rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="don-message" className="block text-sm mb-1">Message (facultatif)</label>
              <textarea
                id="don-message"
                rows={2}
                value={donor.message}
                onChange={(e) => setDonor({ ...donor, message: e.target.value })}
                className="w-full rounded-xl border-2 border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-base outline-none focus:border-[var(--color-success)]"
              />
            </div>
            <label className="sm:col-span-2 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={donor.newsletter}
                onChange={(e) => setDonor({ ...donor, newsletter: e.target.checked })}
                className="mt-1"
              />
              <span>Je souhaite recevoir les nouvelles de Taka Inside (quelques e-mails par an).</span>
            </label>
          </div>

          <p className="text-sm font-semibold mb-3">Méthode de paiement :</p>
          <div id="method-grid" className="grid grid-cols-2 gap-2 mb-4" aria-live="polite">
            {methodsState === "loading" && (
              <span className="text-sm text-[var(--color-muted)] py-2">Chargement des moyens de paiement…</span>
            )}
            {methodsState === "error" && (
              <button
                type="button"
                onClick={() => void loadMethods()}
                className="method-btn min-h-11 rounded-lg border-2 border-[var(--color-border)] px-3 text-sm font-medium hover:border-[var(--color-success)]"
              >
                Réessayer
              </button>
            )}
            {methodsState === "ready" &&
              visibleMethods.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  aria-pressed={method === item.code}
                  onClick={() => setMethod(item.code)}
                  className={`method-btn min-h-11 rounded-lg border-2 px-3 text-sm font-medium transition-colors ${
                    method === item.code
                      ? "border-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]"
                      : "border-[var(--color-border)] hover:border-[var(--color-success)]"
                  }`}
                >
                  {item.displayName || METHOD_FALLBACK[item.code].label}
                </button>
              ))}
          </div>

          {methodsState === "ready" && visibleMethods.length === 0 && (
            <p className="text-sm text-[var(--color-danger)] mb-4">Aucun moyen de paiement disponible.</p>
          )}
          {error && (
            <p id="methods-error" role="alert" className="text-sm text-[var(--color-danger)] mb-4">
              {error}
            </p>
          )}

          <button
            type="button"
            id="pay-btn"
            onClick={() => void handlePayment()}
            disabled={finalAmount <= 0 || !method || !identityComplete || loading}
            className="w-full min-h-11 rounded-xl bg-[var(--color-inverse)] px-4 py-4 text-base font-semibold text-[var(--color-inverse-foreground)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Redirection…" : `Donner ${formatEuro(finalAmount)}`}
          </button>
        </div>

        <div className="rounded-2xl bg-[var(--color-inverse)] p-6 text-[var(--color-inverse-foreground)]">
          <h2 className="font-display text-xl font-bold">Paiement sécurisé</h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            {currentMethod?.description ||
              METHOD_FALLBACK[method ?? ""]?.description ||
              (methodsState === "error"
                ? "Moyens de paiement indisponibles."
                : "Sélectionnez une méthode de paiement.")}
          </p>
          <div className="text-center py-8">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/10">
              <svg
                className="h-8 w-8 text-[var(--color-muted)]"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              Paiement sécurisé par{" "}
              <span id="provider-name" className="font-medium text-[var(--color-inverse-foreground)]">
                {currentMethod?.displayName || METHOD_FALLBACK[method ?? ""]?.label || "—"}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
