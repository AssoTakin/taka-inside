import { MetadataRoute } from "next";

// Canonique : .org est le domaine de référence (le .bj et les previews en héritent).
const BASE_URL = "https://takainside.org";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/paiement",
        "/panier",
        "/api/",
        // Les previews Vercel (?preview=...) ne doivent jamais être indexées.
        "/*?preview=",
      ],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  };
}
