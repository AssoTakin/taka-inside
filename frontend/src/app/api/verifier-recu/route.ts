import { NextRequest, NextResponse } from "next/server";
import { strapiUrl, strapiHeaders } from "@/lib/order-fulfillment";
import { verificationCodeMatches } from "@/lib/receipt-verification";

/**
 * Contrôle d'authenticité d'un reçu de don.
 *
 * Le reçu PDF imprime un code HMAC(numéro de reçu, montant). Cette route
 * retrouve la fiche `dons` correspondante dans Strapi et recalcule le code :
 * un faux reçu — même avec un numéro copié sur un vrai — ne passe pas, sauf si
 * le montant et le numéro correspondent à un don réellement enregistré.
 *
 * Ne renvoie jamais d'adresse e-mail ni d'adresse postale : uniquement le
 * montant, la date et un nom abrégé.
 */

const NUMERO_REGEX = /^TI-\d{4}-\d{4,6}$/;
const WINDOW_MS = 60_000;
const MAX_HITS = 12;
const hits = new Map<string, { count: number; reset: number }>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_HITS;
}

type DonRecord = {
  numero_recu?: string;
  montant?: number;
  date_don?: string;
  createdAt?: string;
  prenom?: string;
  nom?: string;
  email?: string;
  anonyme?: boolean;
  statut?: string;
};

function abrevieName(don: DonRecord): string {
  if (don.anonyme) return "Donateur anonyme";
  const prenom = String(don.prenom || "").trim();
  const nom = String(don.nom || "").trim();
  if (prenom && nom) return `${prenom} ${nom.charAt(0).toUpperCase()}.`;
  if (prenom) return prenom;
  if (nom) return `${nom.charAt(0).toUpperCase()}.`;
  const email = String(don.email || "").trim();
  if (email.includes("@")) {
    const local = email.split("@")[0];
    return `${local.slice(0, 2)}***`;
  }
  return "Donateur";
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "inconnu";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans une minute." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const { numero, code } = (body || {}) as { numero?: string; code?: string };
  const cleanNumero = String(numero || "").trim().toUpperCase();
  const cleanCode = String(code || "").trim();

  if (!NUMERO_REGEX.test(cleanNumero)) {
    return NextResponse.json(
      { error: "Numéro de reçu invalide. Format attendu : TI-2026-00012." },
      { status: 400 }
    );
  }
  if (cleanCode.replace(/[^0-9A-Za-z]/g, "").length !== 8) {
    return NextResponse.json(
      { error: "Le code de contrôle comporte 8 caractères (ex. 7K2M-9XQF)." },
      { status: 400 }
    );
  }

  const query =
    `${strapiUrl}/api/dons?filters[numero_recu][$eq]=${encodeURIComponent(cleanNumero)}` +
    "&fields[0]=numero_recu&fields[1]=montant&fields[2]=date_don&fields[3]=prenom" +
    "&fields[4]=nom&fields[5]=email&fields[6]=anonyme&fields[7]=statut&pagination[pageSize]=1";

  let don: DonRecord | null = null;
  try {
    const res = await fetch(query, { headers: strapiHeaders(), cache: "no-store" });
    if (!res.ok) {
      console.error("[VerifRecu] Strapi", res.status);
      return NextResponse.json(
        { error: "Vérification momentanément indisponible. Réessayez plus tard." },
        { status: 503 }
      );
    }
    const json = (await res.json()) as { data?: DonRecord[] };
    don = json?.data?.[0] ?? null;
  } catch (err) {
    console.error("[VerifRecu] Erreur réseau:", err);
    return NextResponse.json(
      { error: "Vérification momentanément indisponible. Réessayez plus tard." },
      { status: 503 }
    );
  }

  if (!don) {
    return NextResponse.json({
      valide: false,
      motif: "Aucun don n'est enregistré sous ce numéro de reçu.",
    });
  }

  const montant = Number(don.montant);
  if (!Number.isFinite(montant)) {
    return NextResponse.json({
      valide: false,
      motif: "Ce reçu ne peut pas être contrôlé.",
    });
  }

  if (!verificationCodeMatches(cleanNumero, montant, cleanCode)) {
    return NextResponse.json({
      valide: false,
      motif: "Le code ne correspond pas à ce numéro de reçu.",
    });
  }

  const date = don.date_don || don.createdAt || null;
  return NextResponse.json({
    valide: true,
    numero: don.numero_recu || cleanNumero,
    montant,
    devise: "EUR",
    date,
    donateur: abrevieName(don),
    statut: don.statut || null,
    message:
      "Reçu authentique : il correspond à un don enregistré par Taka Inside et encaissé par le prestataire de paiement.",
  });
}
