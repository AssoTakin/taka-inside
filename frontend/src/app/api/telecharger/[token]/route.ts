import { NextRequest, NextResponse } from "next/server";
import { buildReceiptPdf, receiptFileName, type ReceiptData } from "@/lib/receipt";
import {
  estComplet,
  fusionnerPlages,
  lireEtat,
  plageDemandee,
  type EtatFichier,
  type EtatTelechargements,
} from "@/lib/digital-state";
import { crc32, parseZipTail, planAppend, planWrap, slicesForRange, type ArchivePlan } from "@/lib/zip-append";

/**
 * Livraison des contenus numériques.
 *
 * Règles :
 *  - le lien est un jeton personnel, valable DOWNLOAD_TTL_DAYS jours tant que le
 *    téléchargement n'est pas terminé ;
 *  - plus de plafond de téléchargements : le transfert est **reprenable**
 *    (HTTP Range) après une coupure ;
 *  - chaque téléchargement sert une archive qui contient le fichier acheté
 *    **et le reçu PDF** de la commande ;
 *  - dès que la couverture des octets atteint la taille totale, le lien est
 *    marqué consommé et refusé (410) pour de bon.
 *
 * Le fichier payant n'est jamais joignable directement : le proxy média Strapi
 * exige l'en-tête `x-media-secret`.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const strapiUrl =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  process.env.STRAPI_API_URL ||
  "http://localhost:1337";
const strapiToken = process.env.STRAPI_API_TOKEN || process.env.NEXT_PUBLIC_STRAPI_API_TOKEN;
const mediaSecret = process.env.MEDIA_INTERNAL_SECRET || "";

const authHeaders: Record<string, string> = {
  "Content-Type": "application/json",
  ...(strapiToken ? { Authorization: `Bearer ${strapiToken}` } : {}),
};

/* --------------------------- Strapi / médias --------------------------- */

/** Extrait la clé objet R2 d'une URL Strapi : `/api/media/<clé>`, `<endpoint>/<bucket>/<clé>` ou `/<clé>`. */
function keyFromUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  let url = raw.trim();
  try {
    url = decodeURIComponent(url);
  } catch {
    /* url déjà décodée */
  }
  const clean = url.split("?")[0].split("#")[0];
  if (clean.includes("/api/media/")) return clean.split("/api/media/").pop() || null;
  const parts = clean.split("/").filter(Boolean);
  return parts.length ? parts[parts.length - 1] : null;
}

function isDigitalItem(p: Record<string, unknown>): boolean {
  const values = [p.type, p.productType, p.type_produit, p.categorie]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  return values.some((v) => ["digital", "numerique", "album", "single", "mp3", "zip"].includes(v));
}

interface DigitalFile {
  documentId: string;
  nom: string;
  cle: string;
  devise?: string | null;
}

async function produitDigital(p: Record<string, unknown>): Promise<DigitalFile | null> {
  const documentId = typeof p.documentId === "string" ? p.documentId : null;
  const numericId = p.id != null && /^\d+$/.test(String(p.id)) ? String(p.id) : null;
  if (!documentId && !numericId) return null;

  const filters = [
    ...(documentId ? [`filters[documentId][$eq]=${encodeURIComponent(documentId)}`] : []),
    ...(numericId ? [`filters[id][$eq]=${encodeURIComponent(numericId)}`] : []),
  ];

  for (const filter of filters) {
    const res = await fetch(
      `${strapiUrl}/api/produits?${filter}&populate=fichier_numerique&pagination[pageSize]=1`,
      { headers: authHeaders, cache: "no-store" },
    );
    if (!res.ok) continue;
    const product = (await res.json())?.data?.[0];
    if (!product) continue;
    const attrs = product.attributes ?? product;
    const cle = keyFromUrl(attrs.fichier_numerique?.url);
    if (!cle) continue;
    return {
      documentId: String(product.documentId ?? documentId ?? numericId),
      nom: String(attrs.nom || attrs.titre || p.name || "album"),
      cle,
      devise: attrs.devise ? String(attrs.devise).toUpperCase() : null,
    };
  }
  return null;
}

/** Tous les contenus numériques d'une commande (une commande peut en contenir plusieurs). */
async function fichiersNumeriques(produits: Record<string, unknown>[]): Promise<DigitalFile[]> {
  const vus = new Set<string>();
  const fichiers: DigitalFile[] = [];
  for (const ligne of produits) {
    if (!isDigitalItem(ligne)) continue;
    const fichier = await produitDigital(ligne);
    if (!fichier || vus.has(fichier.documentId)) continue;
    vus.add(fichier.documentId);
    fichiers.push(fichier);
  }
  return fichiers;
}

function mediaHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return mediaSecret ? { "x-media-secret": mediaSecret, ...extra } : extra;
}

async function probeSize(cle: string): Promise<number | null> {
  const res = await fetch(`${strapiUrl}/api/media/${encodeURIComponent(cle)}`, {
    headers: mediaHeaders({ Range: "bytes=0-0" }),
    cache: "no-store",
  });
  if (res.status !== 206 && !res.ok) return null;
  const total = Number(String(res.headers.get("content-range") || "").split("/")[1] || 0);
  // Le corps du sondage ne fait qu'un octet : on le consomme au lieu de l'annuler.
  // `body.cancel()` sur le fetch instrumenté par Next ne se résout pas (la requête
  // reste suspendue jusqu'au timeout du socket) ; lire le corps libère la connexion.
  if (res.status === 206) {
    try {
      await res.arrayBuffer();
    } catch {
      /* corps déjà libéré */
    }
  }
  if (total) return total;
  return Number(res.headers.get("content-length") || 0) || null;
}

async function readRange(cle: string, debut: number, fin: number): Promise<Uint8Array | null> {
  const res = await fetch(`${strapiUrl}/api/media/${encodeURIComponent(cle)}`, {
    headers: mediaHeaders({ Range: `bytes=${debut}-${fin}` }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
}

/** CRC32 d'un fichier, calculé en flux (aucune copie complète en mémoire). */
async function crc32Stream(cle: string, taille: number): Promise<number | null> {
  const res = await fetch(`${strapiUrl}/api/media/${encodeURIComponent(cle)}`, {
    headers: mediaHeaders(),
    cache: "no-store",
  });
  if (!res.ok || !res.body) return null;
  const reader = res.body.getReader();
  let crc = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) crc = crc32(value, crc);
  }
  void taille;
  return crc;
}

/* ----------------------------- Reçu / archive ----------------------------- */

const MOYENS: Record<string, string> = {
  stripe: "Carte bancaire (Stripe)",
  fedapay: "Mobile Money (FedaPay)",
  paypal: "PayPal",
  gratuit: "Offert",
};

function buildReceipt(commande: any, attrs: any, deviseFallback: string): Uint8Array {
  const produits: Record<string, any>[] = Array.isArray(attrs.produits) ? attrs.produits : [];
  const lignes = produits.map((ligne) => {
    const quantite = Number(ligne.quantite ?? ligne.quantity ?? 1) || 1;
    const prixUnitaire = Number(ligne.prix ?? ligne.price ?? 0) || 0;
    return {
      nom: String(ligne.name ?? ligne.nom ?? ligne.titre ?? "Contenu numérique"),
      quantite,
      prixUnitaire,
      total: Number(ligne.total ?? prixUnitaire * quantite) || prixUnitaire * quantite,
    };
  });

  const total = Number(attrs.total ?? attrs.montant_paye ?? 0) || 0;
  const devise = String(attrs.devise_commande || deviseFallback || "EUR").toUpperCase();
  const numero = String(commande.id ?? commande.documentId ?? "").padStart(6, "0");
  const code = String(attrs.methode_paiement || "stripe").toLowerCase();
  const moyen = MOYENS[code] || code;

  const data: ReceiptData = {
    numero,
    dateAchat: new Date(attrs.createdAt || Date.now()),
    clientNom: String(attrs.nomClient || attrs.email || "Client"),
    clientEmail: String(attrs.email || ""),
    pays: attrs.pays ? String(attrs.pays) : null,
    lignes: lignes.length ? lignes : [{ nom: "Contenu numérique", quantite: 1, prixUnitaire: total, total }],
    total,
    devise,
    moyenPaiement: moyen,
    reference: attrs.transaction_id ? String(attrs.transaction_id) : null,
  };
  return buildReceiptPdf(data);
}

/* ------------------------------- handler -------------------------------- */

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  try {
    // Un hoquet de Strapi (5xx, coupure) ne doit pas se traduire par un 502 devant
    // l'acheteur : une seconde tentative suffit à absorber ces incidents courts.
    let res: Response | null = null;
    for (let essai = 0; essai < 2; essai++) {
      try {
        const tentative = await fetch(
          `${strapiUrl}/api/commandes?filters[token_telechargement][$eq]=${encodeURIComponent(token)}&pagination[pageSize]=1`,
          { headers: authHeaders, cache: "no-store" },
        );
        if (tentative.ok || tentative.status < 500) {
          res = tentative;
          break;
        }
        console.error("[Download] Strapi commande:", tentative.status);
      } catch (error) {
        console.error("[Download] Strapi commande:", error);
      }
      if (essai === 0) await new Promise((suite) => setTimeout(suite, 250));
    }
    if (!res || !res.ok) {
      return NextResponse.json({ error: "Erreur serveur" }, { status: 502 });
    }

    const commande = (await res.json())?.data?.[0];
    if (!commande) {
      return NextResponse.json({ error: "Lien de téléchargement invalide ou expiré" }, { status: 404 });
    }

    const attrs = commande.attributes ?? commande;
    const commandeId = commande.documentId ?? commande.id;

    if (!["paye", "livre"].includes(String(attrs.statut))) {
      return NextResponse.json({ error: "Paiement non confirmé" }, { status: 403 });
    }
    if (attrs.date_expiration_telechargement && new Date(attrs.date_expiration_telechargement) < new Date()) {
      return NextResponse.json({ error: "Lien de téléchargement expiré" }, { status: 410 });
    }

    const produits: Record<string, unknown>[] = Array.isArray(attrs.produits) ? attrs.produits : [];
    const fichiers = await fichiersNumeriques(produits);
    if (!fichiers.length) {
      console.error("[Download] Aucun fichier numérique pour la commande", commandeId);
      return NextResponse.json(
        { error: "Fichier indisponible pour cette commande. Contactez le support." },
        { status: 404 },
      );
    }

    const etat: EtatTelechargements = lireEtat(attrs.etat_telechargements);
    const demandee = req.nextUrl.searchParams.get("f");
    const fichier = demandee
      ? fichiers.find((f) => f.documentId === demandee)
      : fichiers[0];
    if (!fichier) {
      return NextResponse.json({ error: "Fichier inconnu pour cette commande" }, { status: 404 });
    }

    /* ---- aperçu JSON (utilisé par la page de téléchargement) ---- */
    if (req.nextUrl.searchParams.get("meta") === "1") {
      return NextResponse.json({
        expiration: attrs.date_expiration_telechargement ?? null,
        fichiers: fichiers.map((f) => {
          const e = etat.fichiers[f.documentId];
          return {
            documentId: f.documentId,
            nom: f.nom,
            taille: e?.taille ?? null,
            termineLe: e?.termine_le ?? null,
          };
        }),
      });
    }

    /* ---- état du fichier ---- */
    const existant = etat.fichiers[fichier.documentId];
    if (existant?.termine_le) {
      return NextResponse.json(
        {
          error: "Téléchargement déjà effectué : ce lien a été désactivé.",
          termineLe: existant.termine_le,
        },
        { status: 410 },
      );
    }

    const sourceSize = await probeSize(fichier.cle);
    if (!sourceSize) {
      console.error("[Download] Taille du média inconnue:", fichier.cle);
      return NextResponse.json({ error: "Fichier indisponible. Contactez le support." }, { status: 502 });
    }

    const orderDate = new Date(attrs.createdAt || Date.now());
    const receipt = buildReceipt(commande, attrs, fichier.devise || "");
    const receiptEntry = {
      name: receiptFileName(String(commande.id ?? commandeId).padStart(6, "0")),
      data: receipt,
      date: orderDate,
    };

    let plan: ArchivePlan | null = null;
    let crc = existant?.crc32 ?? null;

    if (/\.zip$/i.test(fichier.cle)) {
      const tailleQueue = Math.min(sourceSize, 66_000);
      const queue = await readRange(fichier.cle, sourceSize - tailleQueue, sourceSize - 1);
      const structure = queue ? parseZipTail(queue, sourceSize) : null;
      if (structure) {
        plan = planAppend(structure, receiptEntry);
      } else {
        console.error("[Download] Archive illisible, livraison sans reçu:", fichier.cle);
      }
    } else {
      if (crc == null) {
        crc = await crc32Stream(fichier.cle, sourceSize);
      }
      if (crc != null) {
        plan = planWrap(
          fichier.cle.split("/").pop() || "contenu",
          sourceSize,
          crc,
          orderDate,
          receiptEntry,
        );
      }
    }

    if (!plan) {
      return NextResponse.json(
        { error: "Fichier indisponible. Contactez le support." },
        { status: 502 },
      );
    }

    /* ---- plage demandée ---- */
    const total = plan.total;
    const plage = plageDemandee(req.headers.get("range"), total);
    if (plage === "invalide") {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${total}`, "Accept-Ranges": "bytes" },
      });
    }
    const debut = plage ? plage.debut : 0;
    const fin = plage ? plage.fin : total - 1;

    const nomFichier = `${fichier.nom
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toUpperCase() || "TELECHARGEMENT"}.ZIP`;

    const slices = slicesForRange(plan, debut, fin);
    const commandeCle = commandeId;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let ecrits = 0;
        try {
          for (const slice of slices) {
            if (slice.kind === "literal") {
              controller.enqueue(slice.bytes);
              ecrits += slice.bytes.length;
              continue;
            }
            const reponse = await fetch(`${strapiUrl}/api/media/${encodeURIComponent(fichier.cle)}`, {
              headers: mediaHeaders({
                Range: `bytes=${slice.inputStart}-${slice.inputStart + slice.length - 1}`,
              }),
              cache: "no-store",
            });
            if (!reponse.ok || !reponse.body) {
              throw new Error(`média ${reponse.status}`);
            }
            const reader = reponse.body.getReader();
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value && value.length) {
                controller.enqueue(value);
                ecrits += value.length;
              }
            }
          }
          controller.close();
        } catch (error) {
          console.error("[Download] Flux interrompu:", error);
          try {
            controller.error(error);
          } catch {
            /* déjà fermé */
          }
        } finally {
          await enregistrerProgression({
            commandeCle,
            attrs,
            etat,
            fichier,
            debut,
            ecrits,
            total,
            crc,
            sourceSize,
          });
        }
      },
    });

    const headers = new Headers();
    headers.set("Content-Type", "application/zip");
    headers.set("Content-Disposition", `attachment; filename="${nomFichier}"`);
    headers.set("Content-Length", String(fin - debut + 1));
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    if (plage) headers.set("Content-Range", `bytes ${debut}-${fin}/${total}`);

    return new Response(stream, { status: plage ? 206 : 200, headers });
  } catch (err) {
    console.error("[Download] Erreur:", err);
    return NextResponse.json({ error: "Lien de téléchargement invalide ou expiré" }, { status: 500 });
  }
}

/* -------------------------- mise à jour de l'état ------------------------- */

async function enregistrerProgression(args: {
  commandeCle: string;
  attrs: any;
  etat: EtatTelechargements;
  fichier: DigitalFile;
  debut: number;
  ecrits: number;
  total: number;
  crc: number | null;
  sourceSize: number;
}) {
  const { commandeCle, attrs, etat, fichier, debut, ecrits, total, crc, sourceSize } = args;
  if (ecrits <= 0) return;

  try {
    // Relire l'état courant : une autre requête a pu avancer en parallèle.
    const res = await fetch(`${strapiUrl}/api/commandes/${commandeCle}`, {
      headers: authHeaders,
      cache: "no-store",
    });
    const frais = res.ok ? ((await res.json())?.data ?? null) : null;
    const etatCourant = lireEtat((frais?.attributes ?? frais)?.etat_telechargements);

    const courant: EtatFichier = etatCourant.fichiers[fichier.documentId] ?? {
      cle: fichier.cle,
      nom: fichier.nom,
      documentId: fichier.documentId,
      taille: total,
      plages: [],
      termine_le: null,
      tentatives: 0,
      crc32: crc,
    };

    const plages = fusionnerPlages(courant.plages, { debut, fin: debut + ecrits });
    const complet = estComplet(plages, total);

    const maj: EtatFichier = {
      ...courant,
      cle: fichier.cle,
      nom: fichier.nom,
      taille: total,
      plages,
      tentatives: (courant.tentatives || 0) + 1,
      crc32: crc ?? courant.crc32 ?? null,
      termine_le: complet ? new Date().toISOString() : courant.termine_le ?? null,
    };

    etatCourant.fichiers[fichier.documentId] = maj;

    const patch = await fetch(`${strapiUrl}/api/commandes/${commandeCle}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        data: {
          etat_telechargements: etatCourant,
          nombre_telechargements: maj.tentatives,
        },
      }),
    });
    if (!patch.ok) {
      console.error("[Download] État non enregistré:", patch.status);
    } else if (maj.termine_le) {
      console.log(`[Download] Lien consommé (commande ${commandeCle}, ${fichier.nom})`);
    }
  } catch (error) {
    console.error("[Download] Erreur mise à jour état:", error);
  }
}
