"use client";

import { useState } from "react";

type Verification =
  | { valide: true; numero: string; montant: number; date: string | null; donateur: string; message: string }
  | { valide: false; motif: string };

function euros(value: number): string {
  return value.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

function dateFr(iso: string | null): string {
  if (!iso) return "date non communiquée";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "date non communiquée";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

export default function VerifierRecuClient() {
  const [numero, setNumero] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Verification | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setErreur(null);
    setResultat(null);
    try {
      const res = await fetch("/api/verifier-recu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numero, code }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErreur(json?.error || "Vérification impossible pour le moment.");
      } else {
        setResultat(json as Verification);
      }
    } catch {
      setErreur("Le serveur ne répond pas. Réessayez dans un instant.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="verif-numero" className="block text-sm font-semibold mb-1">
            Numéro de reçu *
          </label>
          <input
            id="verif-numero"
            name="numero"
            value={numero}
            onChange={(e) => setNumero(e.target.value.toUpperCase())}
            placeholder="TI-2026-00012"
            autoComplete="off"
            required
            className="w-full px-4 py-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] focus:border-taka-yellow focus:ring-2 focus:ring-taka-yellow/20 outline-none transition-all"
          />
        </div>
        <div>
          <label htmlFor="verif-code" className="block text-sm font-semibold mb-1">
            Code de contrôle *
          </label>
          <input
            id="verif-code"
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="7K2M-9XQF"
            autoComplete="off"
            required
            className="w-full px-4 py-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] focus:border-taka-yellow focus:ring-2 focus:ring-taka-yellow/20 outline-none transition-all tracking-widest"
          />
          <p className="mt-2 text-xs text-[var(--color-muted)]">
            Ces deux informations figurent en bas du PDF reçu par e-mail, sur la ligne « Contrôle
            d&apos;authenticité ».
          </p>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="btn btn-primary w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0"
        >
          {pending ? "Vérification…" : "Vérifier ce reçu"}
        </button>
      </form>

      {erreur && (
        <div className="rounded-xl bg-taka-red/10 border border-taka-red/20 p-4 text-taka-red text-sm">
          {erreur}
        </div>
      )}

      {resultat && resultat.valide && (
        <div className="rounded-xl bg-taka-green/10 border border-taka-green/20 p-4 text-sm space-y-2">
          <p className="font-semibold text-taka-green">Reçu authentique ✓</p>
          <p>
            N° <strong>{resultat.numero}</strong> — {euros(resultat.montant)} —{" "}
            {dateFr(resultat.date)}
          </p>
          <p>Donateur : {resultat.donateur}</p>
          <p className="text-[var(--color-muted)]">{resultat.message}</p>
        </div>
      )}

      {resultat && !resultat.valide && (
        <div className="rounded-xl bg-taka-red/10 border border-taka-red/20 p-4 text-taka-red text-sm">
          {resultat.motif}
        </div>
      )}
    </div>
  );
}
