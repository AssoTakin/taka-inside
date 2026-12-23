import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Taka Inside — L'Art au Service de l'Humain",
    short_name: "Taka Inside",
    description:
      "Association culturelle loi 1901 reconnue d'intérêt général — la culture béninoise comme pont entre les peuples. Éditrice de Made In Bénin Radio.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#0a0a0a",
    lang: "fr",
    dir: "ltr",
    categories: ["culture", "music", "education"],
    icons: [
      {
        src: "/images/logo-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/images/logo-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
