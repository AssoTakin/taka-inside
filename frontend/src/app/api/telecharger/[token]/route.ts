import { NextRequest, NextResponse } from "next/server";
import { MAX_DOWNLOADS } from "@/lib/digital-policy";

const strapiUrl =
  process.env.NEXT_PUBLIC_STRAPI_API_URL ||
  process.env.STRAPI_API_URL ||
  "http://localhost:1337";
const strapiToken =
  process.env.STRAPI_API_TOKEN || process.env.NEXT_PUBLIC_STRAPI_API_TOKEN;

const authHeaders: Record<string, string> = {
  "Content-Type": "application/json",
  ...(strapiToken ? { Authorization: `Bearer ${strapiToken}` } : {}),
};


/** Extrait la cle objet R2 d'une URL Strapi : `/api/media/<cle>`, `<endpoint>/<bucket>/<cle>` ou `/<cle>`. */
function keyFromUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  let url = raw.trim();
  try {
    url = decodeURIComponent(url);
  } catch {
    /* url deja decodee */
  }
  const clean = url.split("?")[0].split("#")[0];
  if (clean.includes("/api/media/")) {
    return clean.split("/api/media/").pop() || null;
  }
  const parts = clean.split("/").filter(Boolean);
  return parts.length ? parts[parts.length - 1] : null;
}

function isDigitalItem(p: Record<string, unknown>): boolean {
  const values = [p.type, p.productType, p.type_produit, p.categorie]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  return values.some((v) =>
    ["digital", "numerique", "album", "single", "mp3", "zip"].includes(v)
  );
}

/**
 * Retrouve le fichier du produit digital commande.
 * Les lignes de commande ne stockent que l'id produit : on interroge Strapi
 * pour recuperer `fichier_numerique.url` (source de verite, plus de cle devinee).
 */
async function resolveDigitalFile(
  produits: Record<string, unknown>[]
): Promise<{ key: string; nom: string } | null> {
  for (const p of produits) {
    if (!isDigitalItem(p)) continue;
    const documentId = typeof p.documentId === "string" ? p.documentId : null;
    const numericId = p.id != null && /^\d+$/.test(String(p.id)) ? String(p.id) : null;
    if (!documentId && !numericId) continue;

    // Strapi v5 : les lignes de commande stockent le documentId ET l'id numerique.
    // On essaie le documentId d'abord (filtre fiable), puis l'id numerique.
    const filters = [
      ...(documentId ? [`filters[documentId][$eq]=${encodeURIComponent(documentId)}`] : []),
      ...(numericId ? [`filters[id][$eq]=${encodeURIComponent(numericId)}`] : []),
    ];

    for (const filter of filters) {
      const res = await fetch(
        `${strapiUrl}/api/produits?${filter}&populate=fichier_numerique&pagination[pageSize]=1`,
        { headers: authHeaders, cache: "no-store" }
      );
      if (!res.ok) continue;

      const product = (await res.json())?.data?.[0];
      if (!product) continue;
      const attrs = product.attributes ?? product;
      const file = attrs.fichier_numerique;
      const key = keyFromUrl(file?.url);
      if (key) {
        return { key, nom: String(attrs.nom || attrs.titre || p.name || "album") };
      }
    }
  }
  return null;
}

function buildFileName(nom: string, key: string): string {
  const ext = key.includes(".") ? key.split(".").pop()! : "zip";
  const base = nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toUpperCase();
  return `${base || "TELECHARGEMENT"}.${ext}`;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    // 1. Retrouver la commande a partir du token
    const res = await fetch(
      `${strapiUrl}/api/commandes?filters[token_telechargement][$eq]=${encodeURIComponent(
        token
      )}&pagination[pageSize]=1`,
      { headers: authHeaders, cache: "no-store" }
    );

    if (!res.ok) {
      console.error("[Download] Strapi commande:", res.status);
      return NextResponse.json({ error: "Erreur serveur" }, { status: 502 });
    }

    const commande = (await res.json())?.data?.[0];
    if (!commande) {
      return NextResponse.json(
        { error: "Lien de telechargement invalide ou expire" },
        { status: 401 }
      );
    }

    const attrs = commande.attributes ?? commande;

    // 2. Paiement confirme
    if (!["paye", "livre"].includes(String(attrs.statut))) {
      return NextResponse.json({ error: "Paiement non confirme" }, { status: 403 });
    }

    // 3. Lien non expire
    if (attrs.date_expiration_telechargement) {
      if (new Date(attrs.date_expiration_telechargement) < new Date()) {
        return NextResponse.json({ error: "Lien de telechargement expire" }, { status: 401 });
      }
    }

    // 4. Quota de telechargements
    const nbDownloads = Number(attrs.nombre_telechargements) || 0;
    if (nbDownloads >= MAX_DOWNLOADS) {
      return NextResponse.json(
        { error: `Nombre maximum de telechargements atteint (${MAX_DOWNLOADS}/${MAX_DOWNLOADS})` },
        { status: 401 }
      );
    }

    // 5. Fichier reel du produit digital (champ `fichier_numerique`)
    const produits: Record<string, unknown>[] = Array.isArray(attrs.produits)
      ? attrs.produits
      : [];
    const file = await resolveDigitalFile(produits);
    if (!file) {
      console.error("[Download] Aucun fichier_numerique pour la commande", commande.documentId);
      return NextResponse.json(
        { error: "Fichier indisponible pour cette commande. Contactez le support." },
        { status: 404 }
      );
    }

    // 6. Lire l'objet via le proxy media Strapi (bucket R2 prive, aucun secret cote Vercel)
    const media = await fetch(`${strapiUrl}/api/media/${encodeURIComponent(file.key)}`, {
      cache: "no-store",
    });

    if (!media.ok || !media.body) {
      console.error("[Download] Proxy media:", media.status, file.key);
      return NextResponse.json(
        { error: "Fichier indisponible. Contactez le support." },
        { status: 502 }
      );
    }

    // 7. Incrementer le compteur (Strapi v5 : identifiant = documentId)
    const commandeId = commande.documentId ?? commande.id;
    try {
      const upd = await fetch(`${strapiUrl}/api/commandes/${commandeId}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ data: { nombre_telechargements: nbDownloads + 1 } }),
      });
      if (!upd.ok) {
        console.error("[Download] Compteur non mis a jour:", upd.status);
      }
    } catch (err) {
      console.error("[Download] Erreur update compteur:", err);
    }

    // 8. Renvoyer le fichier en piece jointe
    const headers = new Headers();
    headers.set("Content-Type", media.headers.get("content-type") || "application/octet-stream");
    headers.set("Content-Disposition", `attachment; filename="${buildFileName(file.nom, file.key)}"`);
    const length = media.headers.get("content-length");
    if (length) headers.set("Content-Length", length);
    headers.set("Cache-Control", "no-store");

    return new Response(media.body, { status: 200, headers });
  } catch (err) {
    console.error("[Download] Erreur:", err);
    return NextResponse.json(
      { error: "Lien de telechargement invalide ou expire" },
      { status: 401 }
    );
  }
}
