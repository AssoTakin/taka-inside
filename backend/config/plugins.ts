import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  // Provider Cloudflare R2 via l'API S3-compatible AWS
  upload: {
    config: {
      provider: 'aws-s3',
      providerOptions: {
        // Le bucket R2 est privé : les fichiers sont lus via le proxy
        // Strapi `GET /api/media/:key` (src/api/media). Sans ce baseUrl,
        // Strapi renvoie des URLs *.r2.cloudflarestorage.com qui répondent 400.
        baseUrl: env(
          'R2_PUBLIC_BASE_URL',
          'https://taka-inside-production.up.railway.app/api/media'
        ),
        s3Options: {
          credentials: {
            accessKeyId: env('R2_ACCESS_KEY_ID'),
            secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
          },
          region: 'auto',
          endpoint: env('R2_ENDPOINT'),
          params: {
            Bucket: env('R2_BUCKET'),
            ACL: 'public-read',
          },
        },
      },
      actionOptions: {
        upload: {},
        uploadStream: {},
        delete: {},
      },
    },
  },
});

export default config;

