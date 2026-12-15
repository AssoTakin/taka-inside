/**
 * Extrait le texte des pages légales JSX vers une structure JSON
 * (titres / paragraphes / listes) — base de la migration vers Strapi.
 *
 * Usage : node scripts/extract-legal.mjs
 * Sortie : /tmp/legal-<slug>.json + rapport de comparaison de texte.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const PAGES = [
  { slug: "conditions-generales-vente", file: "frontend/src/app/conditions-generales-vente/page.tsx" },
  { slug: "politique-confidentialite", file: "frontend/src/app/politique-confidentialite/page.tsx" },
  { slug: "mentions-legales", file: "frontend/src/app/mentions-legales/page.tsx" },
];

const ENTITIES = {
  "&apos;": "'", "&#39;": "'", "&quot;": '"', "&nbsp;": " ", "&amp;": "&",
  "&laquo;": "«", "&raquo;": "»", "&euro;": "€", "&hellip;": "…",
};

function decode(s) {
  let out = s.replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m] ?? m);
  out = out.replace(/\{"\s"\}/g, " ");
  out = out.replace(/\{\s*'\s*'\s*\}/g, "");
  // Texte brut : on retire les balises inline en gardant leur contenu
  out = out.replace(/<br\s*\/?>/gi, " ");
  out = out.replace(/<[^>]+>/g, "");
  out = out.replace(/<\/?>/g, " ");
  out = out.replace(/\/\*[\s\S]*?\*\//g, " ");
  out = out.replace(/\s+/g, " ").trim();
  return out;
}

function normalize(s) {
  return decode(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
}

function parseElements(src) {
  const elements = [];
  const re = /<(h1|h2|h3|p|li|blockquote)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
  let m;
  while ((m = re.exec(src))) {
    const tag = m[1];
    let inner = m[3];
    // <li> peut contenir un <p> : on garde le texte
    const text = decode(inner);
    if (!text) continue;
    const hrefMatch = inner.match(/href="([^"]+)"/);
    elements.push({ tag, text, href: hrefMatch ? hrefMatch[1] : null });
  }
  return elements;
}

function toSections(elements) {
  const sections = [];
  let current = null;
  for (const el of elements) {
    if (el.tag === "h1") continue;
    if (el.tag === "h2" || el.tag === "h3") {
      current = { heading: el.text, blocks: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { heading: null, blocks: [] };
      sections.push(current);
    }
    if (el.tag === "li") {
      const last = current.blocks[current.blocks.length - 1];
      if (last && last.type === "list") last.items.push(el.text);
      else current.blocks.push({ type: "list", items: [el.text] });
    } else {
      current.blocks.push({ type: "paragraph", text: el.text, href: el.href });
    }
  }
  return sections.filter((s) => s.heading || s.blocks.length);
}

function parseCgv(src) {
  const start = src.indexOf("const articles");
  const end = src.indexOf("\n];", start);
  const block = src.slice(start, end);
  const parts = block.split(/\{\s*title:\s*"([^"]+)",\s*body:\s*\(/).slice(1);
  const sections = [];
  for (let i = 0; i < parts.length; i += 2) {
    const title = parts[i];
    let body = parts[i + 1] || "";
    const closing = body.lastIndexOf("),");
    if (closing >= 0) body = body.slice(0, closing);
    const paras = [];
    const re = /<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g;
    let m;
    while ((m = re.exec(body))) {
      const t = decode(m[1]);
      if (t) paras.push(t);
    }
    if (!paras.length) {
      const t = decode(body);
      if (t) paras.push(t);
    }
    sections.push({
      heading: title,
      blocks: paras.map((text) => ({ type: "paragraph", text, href: null })),
    });
  }
  return sections;
}

for (const page of PAGES) {
  const src = readFileSync(join(ROOT, page.file), "utf8");
  // On ne garde que le rendu (après "return (")
  const start = src.indexOf("return (");
  const render = start >= 0 ? src.slice(start) : src;
  const elements = parseElements(render);
  const sections = page.slug === "conditions-generales-vente" ? parseCgv(src) : toSections(elements);

  // Comparaison : texte de la page vs texte structuré
  const sourceText = normalize(elements.map((e) => e.text).join(" "));
  const structuredText = normalize(
    sections.map((s) => [s.heading, ...s.blocks.flatMap((b) => (b.type === "list" ? b.items : [b.text]))].filter(Boolean).join(" ")).join(" ")
  );
  const same = sourceText === structuredText;

  writeFileSync(`/tmp/legal-${page.slug}.json`, JSON.stringify({ slug: page.slug, sections }, null, 2), "utf8");
  console.log(
    `${page.slug}: ${sections.length} sections, ${sections.reduce((n, s) => n + s.blocks.length, 0)} blocs, texte identique=${same} (${sourceText.length} car.)`
  );
  if (!same) {
    let i = 0;
    while (i < sourceText.length && sourceText[i] === structuredText[i]) i++;
    console.log(`  divergent à ${i}: …${sourceText.slice(Math.max(0, i - 40), i + 40)}…`);
  }
}
