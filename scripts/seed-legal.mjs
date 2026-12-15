/**
 * Publie les pages légales (CGV, confidentialité, mentions) dans Strapi
 * depuis la source canonique frontend/src/content/legal/*.json.
 *
 * Usage :
 *   node scripts/seed-legal.mjs            # simulation (affiche le diff)
 *   node scripts/seed-legal.mjs --apply    # écrit dans Strapi
 *
 * Prérequis : STRAPI_URL, STRAPI_API_TOKEN (token avec droit de mise à jour).
 */
import { readFileSync } from "node:fs";

const APPLY = process.argv.includes("--apply");
const STRAPI = (process.env.STRAPI_URL || "https://taka-inside-production.up.railway.app").replace(/\/$/, "");
const TOKEN = process.env.STRAPI_API_TOKEN;
if (!TOKEN) {
  console.error("STRAPI_API_TOKEN manquant");
  process.exit(1);
}

const IDENTITY = {
  name: "Taka Inside",
  rna: "W133035692",
  siren: "914 156 666",
  siret: "914 156 666 00010",
  ape: "9001Z",
  address: "1 boulevard de la Pérouse, 13008 Marseille, France",
  email: "kwabo@takainside.org",
};

const DOCS = [
  { slug: "conditions-generales-vente", title: "Conditions Générales de Vente" },
  { slug: "politique-confidentialite", title: "Politique de Confidentialité" },
  { slug: "mentions-legales", title: "Mentions Légales" },
];

const fill = (s) =>
  String(s ?? "")
    .replace(/\{\{name\}\}/g, IDENTITY.name)
    .replace(/\{\{rna\}\}/g, IDENTITY.rna)
    .replace(/\{\{siren\}\}/g, IDENTITY.siren)
    .replace(/\{\{siret\}\}/g, IDENTITY.siret)
    .replace(/\{\{ape\}\}/g, IDENTITY.ape)
    .replace(/\{\{address\}\}/g, IDENTITY.address)
    .replace(/\{\{email\}\}/g, IDENTITY.email);

const text = (t) => [{ type: "text", text: fill(t) }];

function toBlocks(sections) {
  const blocks = [];
  for (const section of sections) {
    if (section.heading) {
      blocks.push({ type: "heading", level: 2, children: text(section.heading) });
    }
    for (const block of section.blocks) {
      if (block.type === "list") {
        blocks.push({
          type: "list",
          format: "unordered",
          children: block.items.map((item) => ({
            type: "list-item",
            children: text(item),
          })),
        });
      } else {
        blocks.push({ type: "paragraph", children: text(block.text) });
      }
    }
  }
  return blocks;
}

async function api(path, init = {}) {
  const res = await fetch(`${STRAPI}/api${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = await res.text();
  let json = null;
  try {
    json = JSON.parse(body);
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new Error(`${init.method || "GET"} ${path} → ${res.status} ${body.slice(0, 300)}`);
  return json;
}

function plainText(blocks) {
  return (blocks || [])
    .flatMap((b) => (b.children || []).flatMap((c) => (c.text ? [c.text] : (c.children || []).map((x) => x.text))))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

let failures = 0;
for (const doc of DOCS) {
  const local = JSON.parse(
    readFileSync(new URL(`../frontend/src/content/legal/${doc.slug}.json`, import.meta.url), "utf8")
  );
  const blocks = toBlocks(local.sections);
  const localText = plainText(blocks);
  const found = await api(`/legal-pages?filters[slug][$eq]=${doc.slug}&populate=*`);
  const existing = found?.data?.[0];
  const remoteText = plainText(existing?.content);
  const same = remoteText === localText;
  console.log(`${doc.slug}: ${blocks.length} blocs, ${localText.length} car., CMS=${existing ? existing.documentId : "absent"}, identique=${same}`);
  if (!APPLY) continue;

  const data = { title: doc.title, slug: doc.slug, content: blocks, lastUpdated: "2026-12-15" };
  try {
    if (existing) {
      await api(`/legal-pages/${existing.documentId}?status=published`, {
        method: "PUT",
        body: JSON.stringify({ data: { ...data, publishedAt: new Date().toISOString() } }),
      });
      console.log(`  mis à jour (${existing.documentId})`);
    } else {
      await api(`/legal-pages?status=published`, {
        method: "POST",
        body: JSON.stringify({ data: { ...data, publishedAt: new Date().toISOString() } }),
      });
      console.log("  créé");
    }
  } catch (error) {
    failures++;
    console.error(`  ÉCHEC: ${error.message}`);
  }
}

if (failures) process.exit(1);
console.log(APPLY ? "Terminé." : "Simulation terminée (relancer avec --apply).");
