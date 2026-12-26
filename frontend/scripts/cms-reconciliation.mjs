#!/usr/bin/env node
/**
 * Réconciliation Strapi <-> site (garde-fou anti-régression).
 *
 * Objet : garantir qu'un contenu publié dans Strapi est réellement servi par le site,
 * et détecter les deux causes historiques de « j'ai publié mais la page ne change pas » :
 *   1. une page qui répond 404 alors que le contenu existe (slug sensible à la casse,
 *      mauvais chemin, contenu non publié) ;
 *   2. des modifications enregistrées en BROUILLON mais jamais publiées (bouton « Save »
 *      au lieu de « Publish » dans l'admin Strapi v5).
 *
 * Usage :
 *   node scripts/cms-reconciliation.mjs                 # vérif complète (prod)
 *   SITE_URL=http://localhost:3000 node scripts/...      # vérif locale
 *   STRICT_DRAFT=1 node scripts/...                      # échec si brouillon != publié
 *
 * Variables : NEXT_PUBLIC_STRAPI_API_URL, STRAPI_API_TOKEN, SITE_URL, REVALIDATE_SECRET.
 * Sortie : code 0 si tout concorde, 1 sinon.
 */

const STRAPI = (process.env.NEXT_PUBLIC_STRAPI_API_URL || "https://taka-inside-production.up.railway.app").replace(/\/$/, "");
const SITE = (process.env.SITE_URL || "https://takainside.org").replace(/\/$/, "");
const TOKEN = (process.env.STRAPI_API_TOKEN || "").replace(/^"+|"+$/g, "").trim();
const STRICT_DRAFT = process.env.STRICT_DRAFT === "1";

const COLLECTIONS = [
  { uid: "artistes", path: (s) => `/label-musical/${s}`, markers: ["nom", "name"] },
  { uid: "produits", path: (s) => `/boutique/${s}`, markers: ["nom", "name"] },
  { uid: "projets", path: (s) => `/projets/${s}`, markers: ["titre", "title"] },
  // `coming-soon` est servi par une route interne (écran « site en construction »), pas par le
  // CMS : on ne le compare pas, sinon faux positif à chaque exécution.
  { uid: "page-contents", path: (s) => `/${s}`, markers: ["title", "titre"], skip: ["coming-soon"] },
];

const results = [];
const problems = [];

function decode(str) {
  return String(str || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/&#x?[0-9a-f]+;/gi, " ");
}

function text(html) {
  return decode(String(html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

async function strapi(path) {
  const res = await fetch(`${STRAPI}/api/${path}`, {
    headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
  });
  if (!res.ok) throw new Error(`Strapi ${path} -> HTTP ${res.status}`);
  return res.json();
}

async function page(url) {
  const started = Date.now();
  const res = await fetch(url, { headers: { "cache-control": "no-cache" }, redirect: "manual" });
  const body = res.status === 200 ? await res.text() : "";
  return { status: res.status, ms: Date.now() - started, body };
}

async function checkCollection({ uid, path, markers, skip }) {
  const base = `${uid}?status=published&pagination[pageSize]=100&populate=*`;
  let published = [];
  try {
    const json = await strapi(base);
    published = json.data || [];
  } catch (err) {
    problems.push(`[${uid}] lecture Strapi impossible : ${err.message}`);
    return;
  }

  // Comparaison brouillon / publié : détecte les modifications non publiées.
  const drafts = new Map();
  try {
    const json = await strapi(`${uid}?status=draft&pagination[pageSize]=100&fields[0]=slug&fields[1]=updatedAt&fields[2]=publishedAt`);
    for (const d of json.data || []) drafts.set(d.slug, d);
  } catch {
    /* status=draft indisponible : on ignore */
  }

  for (const item of published) {
    const slug = item.slug || item.documentId;
    if (!slug) continue;
    if (skip && skip.includes(slug)) continue;

    const draft = drafts.get(slug);
    const draftNewer =
      draft && item.publishedAt && draft.updatedAt &&
      new Date(draft.updatedAt).getTime() > new Date(item.publishedAt).getTime() + 1000;

    const label = markers.map((m) => item[m]).find((v) => typeof v === "string" && v.trim()) || slug;
    const url = `${SITE}${path(slug)}`;
    // Sonde de casse : on interroge aussi la variante en MAJUSCULES. Avant le passage à
    // `filters[slug][$eqi]`, cette URL répondait 404 alors que le contenu existait.
    const upper = slug.toUpperCase() !== slug ? `${SITE}${path(slug.toUpperCase())}` : null;

    const main = await page(url);
    const alt = upper ? await page(upper) : { status: 200, ms: 0, body: main.body };

    const present = main.status === 200 && text(main.body).includes(text(label).slice(0, 60));
    const caseOk = !upper || alt.status === 200;

    results.push({
      collection: uid,
      slug,
      url,
      http: main.status,
      ms: main.ms,
      markerFound: present,
      lowerVariant: upper ? alt.status : "-",
      draftNewer: Boolean(draftNewer),
    });

    if (main.status !== 200) problems.push(`[${uid}] ${url} -> HTTP ${main.status} (contenu publié dans Strapi)`);
    else if (!present) problems.push(`[${uid}] ${url} -> 200 mais « ${String(label).slice(0, 40)} » absent du HTML (cache ou rendu)`);
    if (!caseOk) problems.push(`[${uid}] ${upper} -> HTTP ${alt.status} (slug en majuscules non résolu : $eqi manquant)`);
    if (draftNewer) {
      const msg = `[${uid}] « ${slug} » : brouillon modifié le ${draft.updatedAt} mais publié le ${item.publishedAt} → Publish non cliqué`;
      if (STRICT_DRAFT) problems.push(msg);
      else (results.at(-1).warnings = results.at(-1).warnings || []).push(msg);
    }
  }
}

async function checkPurgeGuard() {
  const res = await fetch(`${SITE}/api/revalidate`);
  const ok = res.status === 401;
  results.push({ collection: "api", slug: "/api/revalidate (sans secret)", url: `${SITE}/api/revalidate`, http: res.status, ms: 0, markerFound: ok, lowerVariant: "-", draftNewer: false });
  if (!ok) problems.push(`/api/revalidate sans secret -> HTTP ${res.status} (401 attendu : purge ouverte au public)`);
}

function report() {
  const width = { collection: 13, slug: 26 };
  console.log("");
  console.log(`Strapi  : ${STRAPI}`);
  console.log(`Site    : ${SITE}`);
  console.log("");
  console.log(
    "collection".padEnd(width.collection) + " " +
    "slug".padEnd(width.slug) + " " +
    "HTTP".padEnd(5) + " " +
    "ms".padStart(5) + "  " +
    "texte  minusc. brouillon+"
  );
  console.log("-".repeat(84));
  for (const r of results) {
    console.log(
      String(r.collection).padEnd(width.collection) + " " +
      String(r.slug).slice(0, width.slug).padEnd(width.slug) + " " +
      String(r.http).padEnd(5) + " " +
      String(r.ms).padStart(5) + "  " +
      (r.markerFound ? "ok  " : "KO  ") + "  " +
      String(r.lowerVariant).padEnd(7) + " " +
      (r.draftNewer ? "OUI" : "")
    );
    for (const w of r.warnings || []) console.log(`    ↳ ${w}`);
  }
  console.log("-".repeat(84));
  console.log(`${results.length} vérifications · ${problems.length} problème(s)`);
  if (problems.length) {
    console.log("");
    for (const p of problems) console.log(`  ✗ ${p}`);
    process.exitCode = 1;
  } else {
    console.log("  ✓ Strapi et le site sont cohérents");
  }
}

(async () => {
  if (!TOKEN) console.warn("! STRAPI_API_TOKEN absent : seuls les contenus publics seront listés\n");
  for (const c of COLLECTIONS) await checkCollection(c);
  await checkPurgeGuard();
  report();
})();
