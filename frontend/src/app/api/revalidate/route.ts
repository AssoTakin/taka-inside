import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { clearStrapiCache } from "@/lib/api";

/**
 * Purge à la demande du cache ISR / Data Cache adossé à Strapi.
 *
 * Pourquoi : les pages publiques sont pré-rendues (ISR). Sans purge explicite, une
 * publication dans Strapi n'apparaît qu'après la fenêtre de revalidation (30–60 s,
 * plus la revalidation en arrière-plan). Cet endpoint supprime ce délai.
 *
 * Auth : secret partagé, échec fermé (503 si non configuré, 401 si absent/faux).
 *
 *   curl "https://takainside.org/api/revalidate?secret=$REVALIDATE_SECRET"
 *   curl "https://takainside.org/api/revalidate?secret=…&path=/label-musical/Sessi"
 *   curl -X POST -H "x-revalidate-secret: …" "…/api/revalidate"
 *
 * Sans `path`, tout le site (root layout) est purgé : c'est le geste « je viens de
 * publier dans Strapi, je veux que ce soit en ligne tout de suite ».
 */

const SECRET = (process.env.REVALIDATE_SECRET || "").replace(/^"+|"+$/g, "").trim();

export const dynamic = "force-dynamic";

async function handle(req: NextRequest) {
  if (!SECRET) {
    return NextResponse.json(
      { ok: false, error: "REVALIDATE_SECRET absent de l'environnement" },
      { status: 503 }
    );
  }

  const url = new URL(req.url);
  let provided = url.searchParams.get("secret") || req.headers.get("x-revalidate-secret") || "";

  // Authorization: Bearer <secret> accepté aussi (pratique depuis un webhook Strapi).
  const auth = req.headers.get("authorization") || "";
  if (!provided && auth.toLowerCase().startsWith("bearer ")) provided = auth.slice(7);

  provided = provided.replace(/^"+|"+$/g, "").trim();

  if (!provided || provided !== SECRET) {
    return NextResponse.json({ ok: false, error: "non autorisé" }, { status: 401 });
  }

  const paths = url.searchParams.getAll("path").map((p) => p.trim()).filter(Boolean);

  // 1. Purge de tout le contenu CMS (toutes les requêtes Strapi portent le tag "strapi").
  //    Il n'y a plus de cache mémoire par instance : la purge est donc identique sur toutes
  //    les instances serverless, sans copie résiduelle dans un processus.
  let tagPurged = false;
  try {
    clearStrapiCache();
    revalidateTag("strapi", { expire: 0 });
    tagPurged = true;
  } catch (err) {
    console.warn("[revalidate] revalidateTag a échoué:", err instanceof Error ? err.message : err);
  }

  // 2. Purge des routes pré-rendues (y compris le sitemap, sinon un nouvel artiste reste
  //    invisible pour Google jusqu'à 1 h).
  const revalidated: string[] = [];
  if (paths.length === 0) {
    revalidatePath("/", "layout");
    revalidated.push("/ (layout complet)");
  } else {
    for (const p of paths) {
      const normalized = p.startsWith("/") ? p : `/${p}`;
      revalidatePath(normalized);
      revalidated.push(normalized);
    }
  }
  try {
    revalidatePath("/sitemap.xml");
    revalidated.push("/sitemap.xml");
  } catch (err) {
    console.warn("[revalidate] sitemap non purgé:", err instanceof Error ? err.message : err);
  }

  return NextResponse.json(
    { ok: true, tag: tagPurged ? "strapi" : null, revalidated, at: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
