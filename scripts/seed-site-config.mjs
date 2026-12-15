#!/usr/bin/env node
/**
 * Met à jour le single-type `site-config` (identité légale + textes corrigés).
 *
 *   node scripts/seed-site-config.mjs           # aperçu (aucune écriture)
 *   node scripts/seed-site-config.mjs --apply   # écrit dans Strapi
 *
 * Idempotent : seuls les champs listés sont envoyés. Les valeurs sont la
 * source canonique de l'identité affichée sur les pages légales.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ENV_FILE = process.env.HERMES_ENV_FILE || "/root/.hermes/profiles/taka-inside/.env";

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    const value = m[2].replace(/^["']|["']$/g, "");
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}
loadEnv(ENV_FILE);

const STRAPI_URL = (process.env.STRAPI_API_URL || "https://taka-inside-production.up.railway.app").replace(/\/$/, "");
const TOKEN = process.env.STRAPI_API_TOKEN;
if (!TOKEN) {
  console.error("STRAPI_API_TOKEN manquant");
  process.exit(1);
}

const DATA = {
  siteName: "Taka Inside",
  tagline: "L'Art au Service de l'Humain",
  legalName: "Taka Inside",
  rna: "W133035692",
  siren: "914 156 666",
  siret: "914 156 666 00010",
  ape: "9001Z",
  legalAddress: "1 boulevard de la Pérouse, 13008 Marseille, France",
  contactAddress: "1 boulevard de la Pérouse, 13008 Marseille, France",
  contactEmail: "kwabo@takainside.org",
  copyrightText: "Taka Inside. Tous droits réservés.",
};

async function strapi(pathname, init = {}) {
  const res = await fetch(`${STRAPI_URL}/api${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) throw new Error(`${init.method || "GET"} ${pathname} → ${res.status} ${text.slice(0, 400)}`);
  return body;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const current = await strapi("/site-config");
  const docId = current?.data?.documentId;
  const attrs = current?.data ?? {};
  console.log(`site-config documentId=${docId}`);
  for (const [key, value] of Object.entries(DATA)) {
    const before = attrs[key];
    if (before === value) {
      console.log(`  = ${key} (inchangé)`);
    } else {
      console.log(`  ~ ${key}: ${JSON.stringify(before ?? null)} → ${JSON.stringify(value)}`);
    }
  }
  if (!apply) {
    console.log("\nDry-run : relancer avec --apply pour écrire.");
    return;
  }
  await strapi(`/site-config`, { method: "PUT", body: JSON.stringify({ data: DATA }) });
  const after = (await strapi("/site-config"))?.data ?? {};
  const ko = Object.entries(DATA).filter(([k, v]) => after[k] !== v);
  if (ko.length) {
    console.error("Vérification échouée :", ko.map(([k]) => k).join(", "));
    process.exit(1);
  }
  console.log(`\nsite-config mis à jour et vérifié (${Object.keys(DATA).length} champs).`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
