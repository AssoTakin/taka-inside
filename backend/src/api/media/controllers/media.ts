import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { Readable } from "node:stream";

/**
 * Proxy de lecture des médias stockés sur Cloudflare R2.
 *
 * Le bucket `taka-inside-digital` est privé : une URL
 * `*.r2.cloudflarestorage.com/...` répond 400 sans signature. Plutôt que
 * d'ouvrir le bucket au public, Strapi sert les objets avec ses propres
 * credentials via cette route publique en lecture seule.
 *
 * Le provider d'upload est configuré avec
 * `baseUrl = <PUBLIC_URL>/api/media`, donc les fichiers téléversés dans
 * l'admin reçoivent directement une URL exploitable par le site.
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
};

function guessContentType(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase() || "";
  return MIME_BY_EXT[ext] || "application/octet-stream";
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

    try {
      const object = await getClient().send(
        new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }),
      );

      ctx.set("Content-Type", object.ContentType || guessContentType(key));
      if (object.ContentLength) {
        ctx.set("Content-Length", String(object.ContentLength));
      }
      if (object.ETag) ctx.set("ETag", object.ETag);
      ctx.set("X-Content-Type-Options", "nosniff");
      // Les noms de fichiers contiennent déjà un hash : le contenu ne change pas.
      ctx.set("Cache-Control", "public, max-age=31536000, immutable");

      ctx.status = 200;
      ctx.body = object.Body as Readable;
    } catch (error: any) {
      const status = error?.$metadata?.httpStatusCode;
      if (status === 404 || error?.name === "NoSuchKey" || error?.name === "NotFound") {
        return ctx.notFound("Média introuvable");
      }
      strapi.log.error(`[media] lecture impossible (${key}) : ${error?.message || error}`);
      ctx.throw(502, "Média indisponible");
    }
  },
};
