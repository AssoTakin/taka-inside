import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { Readable } from "node:stream";

/**
 * Proxy de lecture des médias stockés sur Cloudflare R2.
 *
 * Le bucket `taka-inside-digital` est privé : une URL
 * `*.r2.cloudflarestorage.com/...` répond 400 sans signature. Plutôt que
 * d'ouvrir le bucket au public, Strapi sert les objets avec ses propres
 * credentials via cette route.
 *
 * Deux catégories d'objets :
 *  - les médias publics (images de boutique, affiches…) : lisibles par tous,
 *    cache immuable ;
 *  - les fichiers numériques vendus (champ `fichier_numerique` d'un produit) :
 *    refusés ici en 403 sauf appel serveur-à-serveur porteur de l'en-tête
 *    `x-media-secret` (route /api/telecharger du site). Sans ce garde-fou, la
 *    clé R2 seule suffisait à télécharger un album payant sans jeton.
 *
 * La route gère aussi les requêtes `Range` (206 + Content-Range) : c'est ce
 * qui permet la reprise d'un téléchargement interrompu.
 */

let client: S3Client | null = null;

function getClient(): S3Client {
  if (client) return client;
  client = new S3Client({
    region: process.env.R2_REGION || "auto",
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
    },
  });
  return client;
}

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  zip: "application/zip",
};

const IMAGE_EXT = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif", "svg"]);

/**
 * Formats vendus (archives, audio, vidéo). Sur ce site, aucun fichier de ces
 * formats n'est destiné au public : ils ne sont servis qu'avec le secret
 * interne. Protéger par format couvre aussi les fichiers **révoqués** (ancienne
 * version d'une archive remplacée) : sans elle, retirer un fichier d'un produit
 * le rendait immédiatement téléchargeable par tous, la protection étant déduite
 * des références en base. Les images, elles, restent publiques.
 * Pour publier un audio/une archive, la déposer sur un autre support (CDN).
 */
const DIGITAL_EXT = new Set(["zip", "mp3", "m4a", "wav", "flac", "aac", "ogg", "mp4", "m4v"]);


function extOf(key: string): string {
  return key.split(".").pop()?.toLowerCase() || "";
}

function guessContentType(key: string): string {
  return MIME_BY_EXT[extOf(key)] || "application/octet-stream";
}

/* ------------------------------------------------------------------ */
/* Fichiers payants : liste des clés à ne jamais servir publiquement    */
/* ------------------------------------------------------------------ */

let protectedCache: { keys: Set<string>; at: number } | null = null;
let protectedCacheFailed = false;

async function digitalKeys(): Promise<{ keys: Set<string>; failed: boolean }> {
  if (protectedCache && Date.now() - protectedCache.at < 60_000) {
    return { keys: protectedCache.keys, failed: protectedCacheFailed };
  }
  const keys = new Set<string>();
  try {
    const produits: any[] = await (strapi.db.query("api::produit.produit") as any).findMany({
      populate: ["fichier_numerique"],
      limit: 500,
    });
    for (const p of produits) {
      const raw = p?.fichier_numerique;
      const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
      for (const file of list) {
        try {
          // Strapi stocke `ext` avec le point (".zip") ; le fournisseur S3 nomme
          // l'objet `${hash}${ext}`. On couvre aussi le nom déduit de `url`
          // (le fournisseur peut renvoyer une URL absolue R2).
          const hash = file?.hash ? String(file.hash) : "";
          const ext = String(file?.ext || "").replace(/^\./, "");
          if (hash) keys.add(ext ? `${hash}.${ext}` : hash);
          const url = String(file?.url || "");
          const base = url.split("?")[0].split("/").pop() || "";
          if (base) keys.add(base);
          if (file?.name) keys.add(String(file.name));
        } catch {
          /* entrée illisible : ignorée */
        }
      }
    }
    if (!keys.size) {
      strapi.log.warn("[media] aucun fichier numérique référencé : protection inactive");
    }
    protectedCacheFailed = false;
  } catch (error: any) {
    strapi.log.error(`[media] liste des fichiers numériques indisponible : ${error?.message || error}`);
    protectedCacheFailed = true;
  }
  protectedCache = { keys, at: Date.now() };
  return { keys, failed: protectedCacheFailed };
}

/** true = ne pas servir sans le secret interne. */
async function isProtected(key: string): Promise<boolean> {
  if (DIGITAL_EXT.has(extOf(key))) return true;
  const { keys, failed } = await digitalKeys();
  if (keys.has(key)) return true;
  // Si la base ne répond pas, on refuse tout ce qui n'est pas une image.
  if (failed) return !IMAGE_EXT.has(extOf(key));
  return false;
}

/* ------------------------------------------------------------------ */

function parseRange(raw: string | undefined, size: number): { start: number; end: number } | null | "invalid" {
  if (!raw) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(raw.trim());
  if (!m) return "invalid";
  const [, s, e] = m;
  if (s === "" && e === "") return "invalid";
  let start: number;
  let end: number;
  if (s === "") {
    const suffix = Number(e);
    if (!Number.isFinite(suffix) || suffix <= 0) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(s);
    end = e === "" ? size - 1 : Math.min(Number(e), size - 1);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) return "invalid";
  return { start, end };
}

export default {
  async serve(ctx: any) {
    const key = String(ctx.params.key || "").replace(/^\/+/, "");

    // Le bucket est plat : on refuse tout chemin qui tenterait d'en sortir.
    if (!key || key.includes("..")) {
      return ctx.badRequest("Clé de média invalide");
    }
    if (!process.env.R2_BUCKET) {
      ctx.throw(500, "Stockage média non configuré");
    }

    // Fichier vendu : accessible uniquement au serveur (route de téléchargement).
    const wanted = await isProtected(key);
    if (wanted) {
      const secret = process.env.MEDIA_INTERNAL_SECRET;
      const provided = String(ctx.request.headers["x-media-secret"] || "");
      if (!secret || provided !== secret) {
        ctx.set("Cache-Control", "no-store");
        return ctx.forbidden("Ce fichier est protégé. Utilisez votre lien de téléchargement.");
      }
    }

    const rangeHeader = ctx.request.headers.range as string | undefined;

    try {
      // Taille totale : lue sur la réponse (ContentLength) ou via une sonde 1 octet
      // quand le client demande une plage partielle.
      let total = 0;
      let range: { start: number; end: number } | null = null;

      if (rangeHeader) {
        const probe = await getClient().send(
          new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, Range: "bytes=0-0" }),
        );
        total = Number(
          // ContentRange = "bytes 0-0/127028626"
          String(probe.ContentRange || "").split("/")[1] || probe.ContentLength || 0,
        );
        const parsed = total ? parseRange(rangeHeader, total) : null;
        if (parsed === "invalid") {
          ctx.set("Content-Range", `bytes */${total}`);
          ctx.set("Accept-Ranges", "bytes");
          ctx.set("Cache-Control", "no-store");
          return ctx.throw(416, "Plage invalide");
        }
        range = parsed;
      }

      const object = await getClient().send(
        new GetObjectCommand({
          Bucket: process.env.R2_BUCKET,
          Key: key,
          ...(range ? { Range: `bytes=${range.start}-${range.end}` } : {}),
        }),
      );

      ctx.set("Content-Type", object.ContentType || guessContentType(key));
      ctx.set("Accept-Ranges", "bytes");
      if (object.ETag) ctx.set("ETag", object.ETag);
      ctx.set("X-Content-Type-Options", "nosniff");
      if (range) {
        total = total || Number(String(object.ContentRange || "").split("/")[1] || 0);
      } else {
        total = Number(object.ContentLength || 0);
      }
      // Les noms de fichiers contiennent déjà un hash : le contenu ne change pas.
      // Les fichiers protégés ne sont jamais mis en cache par un intermédiaire.
      ctx.set(
        "Cache-Control",
        range || wanted ? "private, no-store" : "public, max-age=31536000, immutable",
      );

      if (range) {
        ctx.status = 206;
        ctx.set(
          "Content-Range",
          `bytes ${range.start}-${range.end}/${total}`,
        );
        ctx.set("Content-Length", String(range.end - range.start + 1));
      } else {
        ctx.status = 200;
        if (total) ctx.set("Content-Length", String(total));
      }

      ctx.body = object.Body as Readable;
    } catch (error: any) {
      // ctx.throw() lève une HttpError Koa : la laisser remonter telle quelle
      // (sinon un 416 deviendrait un 502).
      if (typeof error?.status === "number" && !error?.$metadata) throw error;
      const status = error?.$metadata?.httpStatusCode;
      if (status === 416 || error?.name === "InvalidRange") {
        ctx.set("Cache-Control", "no-store");
        return ctx.throw(416, "Plage invalide");
      }
      if (status === 404 || error?.name === "NoSuchKey" || error?.name === "NotFound") {
        return ctx.notFound("Média introuvable");
      }
      strapi.log.error(`[media] lecture impossible (${key}) : ${error?.message || error}`);
      ctx.throw(502, "Média indisponible");
    }
  },
};
