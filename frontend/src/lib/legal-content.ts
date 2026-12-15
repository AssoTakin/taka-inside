import cgv from "@/content/legal/conditions-generales-vente.json";
import confidentialite from "@/content/legal/politique-confidentialite.json";
import mentions from "@/content/legal/mentions-legales.json";

export type LegalBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

export type LegalSection = { heading: string | null; blocks: LegalBlock[] };

export type LegalDoc = { title: string; sections: LegalSection[] };

export type LegalIdentity = {
  name: string;
  rna: string;
  siren: string;
  siret: string;
  ape: string;
  address: string;
  email: string;
};

/**
 * Identité légale de repli — source unique côté code.
 * Les pages légales publiées dans Strapi font foi ; ce module ne sert que
 * de secours si le CMS est indisponible (jamais de page légale blanche).
 */
export const LEGAL_IDENTITY: LegalIdentity = {
  name: "Taka Inside",
  rna: "W133035692",
  siren: "914 156 666",
  siret: "914 156 666 00010",
  ape: "9001Z",
  address: "1 boulevard de la Pérouse, 13008 Marseille, France",
  email: "kwabo@takainside.org",
};

function pick(config: Record<string, unknown> | null | undefined, key: string): string | null {
  const value = config?.[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

/**
 * Identité affichée sur les pages légales : le CMS fait foi quand le champ
 * est renseigné, sinon repli sur `LEGAL_IDENTITY` (jamais de trou).
 */
export function resolveIdentity(
  config: Record<string, unknown> | null | undefined
): LegalIdentity {
  const email = pick(config, "contactEmail");
  return {
    name: pick(config, "legalName") ?? pick(config, "siteName") ?? LEGAL_IDENTITY.name,
    rna: pick(config, "rna") ?? LEGAL_IDENTITY.rna,
    siren: pick(config, "siren") ?? LEGAL_IDENTITY.siren,
    siret: pick(config, "siret") ?? LEGAL_IDENTITY.siret,
    ape: pick(config, "ape") ?? LEGAL_IDENTITY.ape,
    address: pick(config, "legalAddress") ?? pick(config, "contactAddress") ?? LEGAL_IDENTITY.address,
    email: email && email.includes("@") ? email : LEGAL_IDENTITY.email,
  };
}

/** Remplace les jetons {{...}} du contenu local par l'identité réelle. */
export function interpolate(text: string, identity: LegalIdentity): string {
  return text
    .replace(/\{\{name\}\}/g, identity.name)
    .replace(/\{\{rna\}\}/g, identity.rna)
    .replace(/\{\{siren\}\}/g, identity.siren)
    .replace(/\{\{siret\}\}/g, identity.siret)
    .replace(/\{\{ape\}\}/g, identity.ape)
    .replace(/\{\{address\}\}/g, identity.address)
    .replace(/\{\{email\}\}/g, identity.email);
}

const FALLBACKS: Record<string, { title?: string; sections: LegalSection[] }> = {
  "conditions-generales-vente": cgv as unknown as { title?: string; sections: LegalSection[] },
  "politique-confidentialite": confidentialite as unknown as { title?: string; sections: LegalSection[] },
  "mentions-legales": mentions as unknown as { title?: string; sections: LegalSection[] },
};

export const LEGAL_TITLES: Record<string, string> = {
  "conditions-generales-vente": "Conditions Générales de Vente",
  "politique-confidentialite": "Politique de Confidentialité",
  "mentions-legales": "Mentions Légales",
};

export function fallbackDoc(slug: string): LegalDoc {
  const doc = FALLBACKS[slug];
  return {
    title: LEGAL_TITLES[slug] ?? doc?.title ?? "Informations légales",
    sections: doc?.sections ?? [],
  };
}

function inlineToText(children: unknown): string {
  if (!Array.isArray(children)) return "";
  return children
    .map((child) => {
      const node = child as { type?: string; text?: string; children?: unknown };
      if (node.type === "text") return node.text ?? "";
      if (node.children) return inlineToText(node.children);
      return "";
    })
    .join("");
}

/**
 * Convertit un contenu Strapi (type `blocks`, rich text) en sections
 * rendables. Les titres ouvrent une section ; les listes sont regroupées.
 */
export function blocksToSections(blocks: unknown): LegalSection[] {
  if (!Array.isArray(blocks)) return [];
  const sections: LegalSection[] = [];
  let current: LegalSection | null = null;
  const open = (heading: string | null) => {
    current = { heading, blocks: [] };
    sections.push(current);
    return current;
  };

  for (const raw of blocks) {
    const node = raw as {
      type?: string;
      level?: number;
      children?: unknown;
    };
    if (node.type === "heading") {
      const text = inlineToText(node.children).trim();
      if (text) open(text);
      continue;
    }
    if (!current) open(null);
    if (node.type === "paragraph") {
      const text = inlineToText(node.children).trim();
      if (text) current!.blocks.push({ type: "paragraph", text });
      continue;
    }
    if (node.type === "list") {
      const items = (Array.isArray(node.children) ? node.children : [])
        .map((item) => inlineToText((item as { children?: unknown }).children).trim())
        .filter(Boolean);
      if (items.length) current!.blocks.push({ type: "list", items });
    }
  }
  return sections.filter((s) => s.heading || s.blocks.length);
}

/** Sections locales, jetons résolus. */
export function localSections(slug: string, identity: LegalIdentity): LegalSection[] {
  return fallbackDoc(slug).sections.map((section) => ({
    heading: section.heading ? interpolate(section.heading, identity) : null,
    blocks: section.blocks.map((block) =>
      block.type === "paragraph"
        ? { type: "paragraph" as const, text: interpolate(block.text, identity) }
        : { type: "list" as const, items: block.items.map((i) => interpolate(i, identity)) }
    ),
  }));
}
