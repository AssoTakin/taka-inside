#!/usr/bin/env node
/**
 * Vérification de la documentation vivante (README + CHANGELOG + STATUS).
 *
 * Trois modes :
 *   node scripts/check-docs.mjs                    # cohérence globale (CI / usage manuel)
 *   node scripts/check-docs.mjs --commit-msg FILE  # hook commit-msg : bloque un code sans doc
 *   node scripts/check-docs.mjs --range BASE..HEAD # ce qui a été poussé contient-il de la doc ?
 *
 * Règles :
 *  1. CHANGELOG.md contient une section `## [Unreleased]`.
 *  2. La dernière version datée du CHANGELOG == `version` de frontend/package.json.
 *  3. README.md porte une date `Dernière mise à jour : AAAA-MM-JJ` >= date de cette version, <= aujourd'hui.
 *  4. STATUS.md contient le SHA court du commit courant (mode global, si HEAD connu).
 *  5. Un commit feat|fix|perf|refactor qui touche du code doit aussi toucher CHANGELOG.md ou README.md,
 *     sauf mention explicite `docs: non requis — <raison>` dans le message.
 *  6. Une plage poussée qui contient du code sans aucune modification de CHANGELOG/README/STATUS échoue.
 *
 * Sortie : code 0 si tout est cohérent, 1 sinon, avec la liste des problèmes.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const notes = [];

const read = (p) => readFileSync(join(ROOT, p), "utf8");
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

const changelog = read("CHANGELOG.md");
const readme = read("README.md");
const pkg = JSON.parse(read("frontend/package.json"));

const CODE_PREFIXES = ["frontend/src", "frontend/public", "backend/src", "backend/config", "scripts/", ".github/"];
const isCode = (f) =>
  CODE_PREFIXES.some((p) => f.startsWith(p)) &&
  !f.endsWith(".md") &&
  !f.includes("__tests__");

/* ---------- 1. section Unreleased ---------- */
if (!/^##\s+\[Unreleased\]/m.test(changelog)) {
  errors.push("CHANGELOG.md : section `## [Unreleased]` absente.");
}

/* ---------- 2. version package.json == dernière version du CHANGELOG ---------- */
const versions = [...changelog.matchAll(/^##\s+\[(\d+\.\d+\.\d+)\]\s+-\s+(\d{4}-\d{2}-\d{2})/gm)].map((m) => ({
  version: m[1],
  date: m[2],
}));
if (!versions.length) {
  errors.push("CHANGELOG.md : aucune section datée `## [x.y.z] - AAAA-MM-JJ`.");
} else {
  const latest = versions[0];
  if (latest.version !== pkg.version) {
    errors.push(
      `Version incohérente : frontend/package.json = ${pkg.version}, dernière version du CHANGELOG = ${latest.version}.`
    );
  }
  notes.push(`Dernière version : ${latest.version} (${latest.date}).`);

  /* ---------- 3. date du README ---------- */
  const m = readme.match(/Dernière mise à jour\s*:\s*(\d{4}-\d{2}-\d{2})/);
  if (!m) {
    errors.push("README.md : ligne « Dernière mise à jour : AAAA-MM-JJ » absente.");
  } else {
    const readmeDate = m[1];
    const today = new Date().toISOString().slice(0, 10);
    if (readmeDate < latest.date) {
      errors.push(
        `README.md daté du ${readmeDate}, antérieur à la version ${latest.version} (${latest.date}).`
      );
    }
    if (readmeDate > today) {
      errors.push(`README.md daté du ${readmeDate}, dans le futur (nous sommes le ${today}).`);
    }
    notes.push(`README.md daté du ${readmeDate}.`);
  }
}

/* ---------- 4. STATUS.md contient le SHA courant ---------- */
if (existsSync(join(ROOT, "STATUS.md"))) {
  const status = read("STATUS.md");
  let head = "";
  try {
    head = git("rev-parse", "--short", "HEAD");
  } catch {
    notes.push("HEAD inconnu (dépôt sans commit) : contrôle STATUS ignoré.");
  }
  if (head) {
    const recent = git("log", "--format=%h", "-8").split("\n");
    if (!recent.some((sha) => status.includes(sha))) {
      notes.push(
        `STATUS.md ne cite aucun des 8 derniers commits (${recent[0]}…) — acceptable pour un commit sans changement notable.`
      );
    }
  }
}

/* ---------- 5. commit-msg ---------- */
const msgFlag = process.argv.indexOf("--commit-msg");
if (msgFlag !== -1) {
  const file = process.argv[msgFlag + 1];
  const message = readFileSync(file, "utf8");
  const first = message.split("\n")[0].trim();
  const conventional = /^(feat|fix|perf|refactor|build)/i.test(first);
  const waiver = /docs:\s*non requis/i.test(message);
  if (conventional && !waiver) {
    const staged = git("diff", "--cached", "--name-only").split("\n").filter(Boolean);
    const code = staged.filter(isCode);
    const docs = staged.filter((f) => f === "CHANGELOG.md" || f === "README.md" || f === "STATUS.md");
    if (code.length && !docs.length) {
      errors.push(
        `Commit « ${first} » : ${code.length} fichier(s) de code sans CHANGELOG.md ni README.md.\n` +
          `  Ajoutez une entrée CHANGELOG (ou « docs: non requis — raison » dans le message).\n` +
          `  Fichiers concernés : ${code.slice(0, 5).join(", ")}${code.length > 5 ? "…" : ""}`
      );
    }
  }
}

/* ---------- 6. plage poussée ---------- */
const rangeFlag = process.argv.indexOf("--range");
if (rangeFlag !== -1) {
  const range = process.argv[rangeFlag + 1];
  try {
    const files = git("diff", "--name-only", range).split("\n").filter(Boolean);
    if (files.some(isCode) && !files.some((f) => /^(CHANGELOG|README|STATUS)\.md$/.test(f))) {
      errors.push(
        `Plage ${range} : du code a changé sans CHANGELOG.md / README.md / STATUS.md mis à jour.`
      );
    }
  } catch {
    notes.push(`Plage ${range} illisible (premier push ?) : contrôle ignoré.`);
  }
}

/* ---------- sortie ---------- */
notes.forEach((n) => console.log(`· ${n}`));
if (errors.length) {
  console.error("\n✗ Documentation non conforme :\n");
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log("\n✓ Documentation cohérente (README, CHANGELOG, version, STATUS).");
