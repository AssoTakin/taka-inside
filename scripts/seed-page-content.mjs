/**
 * Alimente les page-contents éditables : fiche association (mission, valeurs,
 * CTA, stats corrigées) et page boutique (accroche).
 *
 * Usage : node scripts/seed-page-content.mjs [--apply]
 */
const APPLY = process.argv.includes("--apply");
const STRAPI = (process.env.STRAPI_URL || "https://taka-inside-production.up.railway.app").replace(/\/$/, "");
const TOKEN = process.env.STRAPI_API_TOKEN;
if (!TOKEN) {
  console.error("STRAPI_API_TOKEN manquant");
  process.exit(1);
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
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new Error(`${init.method || "GET"} ${path} → ${res.status} ${text.slice(0, 300)}`);
  return json;
}

const years = new Date().getFullYear() - 2021;

const ASSOCIATION_FORM_CONFIG = {
  stats: [
    { number: "10+", label: "Projets réalisés", color: "yellow" },
    { number: "5+", label: "Artistes signés", color: "red" },
    { number: String(years), label: "Années d'existence", color: "green" },
    { number: "50+", label: "Bénévoles actifs", color: "foreground" },
  ],
  mission: {
    eyebrow: "Notre mission",
    title: "L'Art au Service de",
    accent: "l'Humain",
  },
  valuesSection: {
    title: "Nos valeurs",
    items: [
      {
        title: "Authenticité",
        color: "yellow",
        desc: "Nous valorisons les expressions culturelles authentiques du Bénin, sans compromis ni dilution.",
      },
      {
        title: "Inclusion",
        color: "green",
        desc: "Tous les talents sont les bienvenus, quels que soient leur parcours ou leur origine.",
      },
      {
        title: "Impact",
        color: "red",
        desc: "Chaque projet doit avoir un impact mesurable sur la communauté et la culture.",
      },
    ],
  },
  cta: {
    donate: {
      title: "Soutenez-nous",
      text: "Votre don permet de financer nos projets culturels, d'accompagner les artistes et de promouvoir le Bénin.",
      label: "Je fais un don",
      href: "/faire-un-don",
    },
    join: {
      title: "Rejoignez-nous",
      text: "Rejoignez notre communauté de passionnés et contribuez activement à la promotion de la culture béninoise.",
      label: "Devenir bénévole",
      href: "/devenir-benevole",
    },
  },
};

const BOUTIQUE = {
  slug: "boutique",
  title: "Notre Boutique",
  subtitle:
    "CDs, t-shirts, produits dérivés et artisanat béninois. Livraison via BeniExpress ou retrait sur place à Cotonou.",
};

async function findPage(slug) {
  const found = await api(`/page-contents?filters[slug][$eq]=${slug}&populate=*`);
  return found?.data?.[0] ?? null;
}

async function upsert(slug, data) {
  const existing = await findPage(slug);
  if (!APPLY) {
    console.log(`${slug}: ${existing ? "mise à jour" : "création"} — ${JSON.stringify(data).length} car.`);
    return;
  }
  if (existing) {
    await api(`/page-contents/${existing.documentId}?status=published`, {
      method: "PUT",
      body: JSON.stringify({ data: { ...data, publishedAt: new Date().toISOString() } }),
    });
    console.log(`${slug}: mis à jour (${existing.documentId})`);
  } else {
    await api(`/page-contents?status=published`, {
      method: "POST",
      body: JSON.stringify({ data: { ...data, slug, publishedAt: new Date().toISOString() } }),
    });
    console.log(`${slug}: créé`);
  }
}

const current = await findPage("association");
const mergedFormConfig = { ...(current?.formConfig ?? {}), ...ASSOCIATION_FORM_CONFIG };

await upsert("association", {
  title: current?.title || "L'Association",
  subtitle: current?.subtitle || "Qui sommes-nous ?",
  formConfig: mergedFormConfig,
});
await upsert("boutique", BOUTIQUE);

console.log(APPLY ? "Terminé." : "Simulation terminée (relancer avec --apply).");
