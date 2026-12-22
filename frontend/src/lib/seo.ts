import { Metadata } from "next";

export const defaultMetadata: Metadata = {
  title: { template: "%s | Taka Inside", default: "Taka Inside — L'Art au Service de l'Humain" },
  description: "Association culturelle et label musical basée au Bénin. Projets innovants, brassage culturel, Made In Bénin Radio.",
  keywords: ["Taka Inside", "Bénin", "culture", "musique", "association", "label musical", "art", "brassage culturel"],
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: "https://takainside.org",
    siteName: "Taka Inside",
    images: [{ url: "https://takainside.org/og-image.jpg", width: 1200, height: 630, alt: "Taka Inside — L'Art au Service de l'Humain" }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@takainsideasso",
    creator: "@takainsideasso",
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
  alternates: { canonical: "https://takainside.org" },
  authors: [{ name: "Taka Inside" }],
  generator: "Next.js",
  applicationName: "Taka Inside",
  referrer: "origin-when-cross-origin",
  creator: "Taka Inside",
  publisher: "Taka Inside",
};

const BRAND_TAIL = /\s*(?:[|—–-]\s*)?Taka\s*Inside\s*$/i;

/** Retire un suffixe marque déjà présent (« | Taka Inside », « Taka Inside »
 *  ou « | Label Musical Taka Inside ») : le template du layout l'ajoute
 *  déjà, sinon on obtient « X | Label Musical Taka Inside | Taka Inside ». */
export function pageTitle(raw: string): string {
  let cleaned = String(raw || "").trim();
  while (BRAND_TAIL.test(cleaned)) {
    const next = cleaned.replace(BRAND_TAIL, "").trim();
    if (next === cleaned) break;
    cleaned = next;
  }
  return cleaned || "Taka Inside — L'Art au Service de l'Humain";
}

export function generatePageMetadata(
  title: string,
  description?: string,
  pathname?: string
): Metadata {
  return {
    title: pageTitle(title),
    description: description || defaultMetadata.description,
    openGraph: {
      ...defaultMetadata.openGraph,
      url: `https://takainside.org${pathname || ""}`,
      title: `${pageTitle(title)} | Taka Inside`,
      description: description || (typeof defaultMetadata.description === "string" ? defaultMetadata.description : undefined),
    },
    twitter: {
      ...defaultMetadata.twitter,
      title: `${pageTitle(title)} | Taka Inside`,
      description: description || (typeof defaultMetadata.description === "string" ? defaultMetadata.description : undefined),
    },
    alternates: { canonical: `https://takainside.org${pathname || ""}` },
  };
}
