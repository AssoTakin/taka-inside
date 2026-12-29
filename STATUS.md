# STATUS — Taka Inside

> **État courant au 2026-12-29** — vérifié ce jour-là sur https://takainside.org et dans Strapi.
> - Site **public** : `site-config.gateEnabled = false`, plus d'écran « en construction ».
> - Boutique : **1 produit en vente — KIKOKO, 4 €, album numérique (13 titres)** ; le T-shirt reste dépublié.
> - Livraison numérique : lien personnel **7 jours, sans plafond**, reprise après coupure (HTTP Range), désactivé une fois le fichier entièrement récupéré (`src/lib/digital-policy.ts`).
> - CGV (`conditions-generales-vente` § 6, Strapi) alignées sur cette politique ; renonciation à la rétractation recueillie au paiement.
> - Paiements : Stripe LIVE (carte) + FedaPay Mobile Money (BJ/TG/CI uniquement).
> - Tests : jest **54/54**, `tsc --noEmit`, `npm run lint` (0 erreur), `next build` verts ; CI « Frontend CI/CD — Vercel » et « Réconciliation CMS ↔ site » vertes.
> - Base purgée le 2026-12-29 : `commandes`, `benevoles`, `message-contacts` à **0** (données de recette retirées, archive hors dépôt).
> - Chiffres de l'accueil : chaque bloc `homepage.stat-item` choisit sa source dans Strapi — `auto` (compteur calculé depuis la base) ou `manuel` (valeur saisie). Résolution par `resolveHomeStats()` ; un bloc `auto` sans donnée (bénévoles à 0) est masqué, un bloc manuel sans `value` aussi.
> - Version **0.11.0**. Les sections datées ci-dessous sont un **journal** : elles décrivent l'état de **leur date**, pas celui d'aujourd'hui.

## Session : 2026-12-26 · « j'ai publié dans Strapi, la page ne se met pas à jour »

| Domaine | État |
| --- | --- |
| Cause | ✅ **cache, pas bug de connexion Strapi ↔ site** : Data Cache Next à 300 s par défaut + `revalidate = 60` de la page + cache mémoire 60 s par instance → jusqu'à ~5 min de retard. Le contenu Strapi était déjà publié (brouillon et publié au même `updatedAt`), seul le HTML sortait du cache |
| Data Cache par défaut (`api.ts`) | ✅ 300 s → 60 s → **10 s** ; toutes les requêtes Strapi portent le tag `strapi` |
| Cache mémoire per-instance | ✅ **supprimé** (`serverCache`, `SSR_CACHE_MS`) : il divergeait d'une instance serverless à l'autre, aucune purge ne pouvait être immédiate |
| Fenêtres par route | ✅ fiche artiste **10 s**, fiche produit **10 s**, pages de contenu **10 s**, pages légales **30 s**, `sitemap.xml` 1 h mais purgé |
| Publication → visible (mesuré en prod) | ✅ `/contact` **13,7 s** (26 s puis 33 s avant resserrage à 10 s) ; fiche artiste `/label-musical/Bmg-yari` **1,4 s** ; purge **1,6 s** |
| `GET\|POST /api/revalidate` | ✅ purge à la demande (`REVALIDATE_SECRET`), échec fermé `401`/`503`, purge aussi `/sitemap.xml` |
| Slug insensible à la casse **partout** | ✅ `filters[slug][$eqi]` + `normalizeSlug()` sur artiste, **produit**, **page-contents**, **legal-pages** et l'API `benevole` : `/label-musical/sessi`, `/boutique/KIKOKO`, `/CONTACT`, `/DEVENIR-BENEVOLE` → **200** (404 avant) |
| Page commande | ✅ `/commande/<id>` relue sans cache (`revalidate: 0`) : un statut de paiement ne peut plus rester « en attente » 30 s |
| Garde-fou automatique | ✅ `frontend/scripts/cms-reconciliation.mjs` (`npm run check:cms`) : **12 vérifications, 0 écart** en prod ; lancé toutes les 3 h par `.github/workflows/cms-reconciliation.yml` (secret `STRAPI_API_TOKEN`), run manuel `51939558903` **success** — le run pré-déploiement `51938711336` avait échoué sur les sondes de casse, ce qui prouve que le garde-fou détecte bien la régression |
| État des contenus de test | ✅ `Bmg-yari` → `genre_musical` = « Hip-hop » (brouillon et publié identiques, même `updatedAt`) ; `/contact` sous-titre d'origine restauré |
| Textes « par défaut » éditables | ✅ les messages de liste vide et surtitres de `/label-musical` et `/boutique` sont des champs CMS (`artistsEmptyText`, `actualitesEmptyText`, `artistsSectionEyebrow`, `actualitesSectionEyebrow`, `page-contents.emptyText`) ; repli sur le texte historique tant qu'ils sont vides |
| Documentation | ✅ `README.md` (« Publier dans Strapi », « Modifier les textes par défaut », pièges, garde-fou) + `CHANGELOG.md` 0.10.0 |
| Commits | `7e252a2`, `8988c10`, `2b4184b`, `6c91e4b`, `4fcd0aa`, `e2ffe86`, `71707e7` — prod `dpl_EKr59pLZxSBE4SiEEosSW1e7bFD4` |
| Version | **0.10.0** |

## Session : 2026-12-22 · boutique — retrait du T-Shirt

| Domaine | État |
| --- | --- |
| Produit « T-Shirt Taka Inside » | ✅ dépublié dans Strapi, **brouillon conservé** (`documentId zl1po8y3a0i0e8ldbymjuym5`, image + champs soutien intacts) — produit non disponible (visuel provisoire) |
| `/boutique` | ✅ ne liste plus que KIKOKO (HTML prod vérifié) |
| `/boutique/t-shirt-taka-inside` | ✅ HTTP 404 après revalidation ISR |
| `/api/produits` (frontend) | ✅ T-shirt absent de la réponse |
| Sitemap | ⏳ retire l'URL au plus tard au cycle horaire (`revalidate = 3600`) |
| Documentation | ✅ `CHANGELOG.md` — entrée `[Unreleased]`, piège Strapi v5 documenté (pas de dépubl. par l'API de contenu) |

## Session : 2026-12-22 · fermeture des bloqueurs de lancement (sécurité + webhook)

| Domaine | État |
| --- | --- |
| `/api/email/send` | ✅ relais ouvert fermé : en-tête `x-internal-secret` exigé (comparaison en temps constant), échec fermé sans `INTERNAL_EMAIL_SECRET` ; seul le webhook Stripe appelle la route |
| Secret webhook Stripe | ✅ rotation réelle : endpoint `we_1UpH3OEKzPeYzUocxNtwuF5Q`, secret réinjecté dans Vercel production, ancien secret supprimé, signature testée |
| Endpoint fantôme `/webhooks/stripe` | ✅ désactivé dans Stripe (recevait du HTML en `200`, échecs silencieux) |
| Single MC Takin | ✅ dépublié dans Strapi (aucun `fichier_numerique`) : retiré de la boutique, de l'API et du sitemap ; brouillon conservé |
| Bouton WhatsApp | ⏸️ non modifié : mesure au `caretRangeFromPoint` sur mobile et desktop — pas de texte sous la pastille dans le flux normal, chevauchement momentané inhérent à un FAB flottant, déplaçable et position mémorisée |
| SEO / partage | ✅ carte OG 1200×630 réelle (`/og-image.jpg`, image/jpeg) + `pageTitle()` ne double plus la marque (« … Taka Inside \| Taka Inside ») |
| Documentation | ✅ `README.md` (contrat `/api/email/send`, règle « un seul endpoint actif », rotation, carte OG) + `CHANGELOG.md` 0.9.6 |
| Livraison FR | ✅ tarifs La Poste 2026 (7,85 € pour un T-shirt) — plus de vente à perte ; Mobile Money réservé à BJ/TG/CI |
| Version | **0.9.7** |

## Session : 2026-12-16 · bouton WhatsApp visible et déplaçable partout

| Domaine | État |
| --- | --- |
| Cause du bouton immobile | ✅ glisser-déposer natif du lien `<a>` (desktop) interrompait les Pointer Events → `draggable={false}`, blocage `dragstart`, `preventDefault()` à l'appui |
| Écran « Site en construction » | ✅ le FAB était monté dans `SiteLayout`, absent de `coming-soon` ; monté dans `app/layout.tsx`, une seule pastille sur toutes les pages |
| Tactile iOS | ✅ `-webkit-touch-callout: none` + `touch-action: none` explicites sur `.taka-fab` |
| Vérifié en prod | ✅ page publique (gate) et site complet : glissement souris (9 empreintes, `[990,407]`) et tactile 390×844 (11 empreintes, `[212,319]`, `scrollY 0`), position mémorisée |
| Tests | ✅ jest **39/39**, `tsc`, `npm run lint`, `next build`, `check-docs` verts |
| Version | **0.9.4** · commit `e535904` |

## Session : 2026-12-16 · bouton WhatsApp flottant + CI réparée

| Domaine | État |
| --- | --- |
| Bouton WhatsApp | ✅ pastille ronde 56 px, logo seul, déplaçable (Pointer Events), position bornée au viewport et mémorisée (`localStorage["taka:whatsapp-fab-position"]`) |
| Traînée | ✅ empreintes interpolées tous les 12 px, 40 max, fondu linéaire 420 ms, flou 2 px ; désactivée sous `prefers-reduced-motion` |
| Accessibilité | ✅ lien cliquable au clavier, flèches = pas de 24 px, clic neutralisé au-delà de 4 px de glissement |
| CI « Frontend CI/CD — Vercel » | ✅ réparée : `CheckoutClient` rappelait `loadMethods` avant sa déclaration (`react-hooks/immutability`) ; ESLint était rouge depuis le 2026-12-15 |
| Tests | ✅ jest **39/39**, `tsc --noEmit`, `npm run lint` et `next build` verts, `check-docs` CHECK=0 |
| Version | **0.9.3** · commits `830b46d`, `b40b979`, `32d48f3` |

## Session : 2026-12-16 · vignettes « Projets en vedette » harmonisées

| Domaine | État |
| --- | --- |
| Vignette MIB Talents À Suivre | ✅ marges blanches supprimées, key visual 16/10 plein cadre (`mib-talents-cover.jpg`), média Strapi id 37 |
| Source des visuels | ✅ `projets.image_couverture` fait foi sur les 3 écrans (`project-cover.ts`), repli local seulement si vide |
| Made In Bénin Radio | ✅ couverture rattachée côté CMS (média id 31) |
| Tests | ✅ jest **32/32**, `tsc --noEmit` et `next build` verts, `check-docs` CHECK=0 |
| Version | **0.9.2** · commit `9eaf891` |

## Session : 2026-12-15 · logo de la section radio restauré

| Domaine | État |
| --- | --- |
| Logo radio | ✅ média `madeinbeninradio-logo-new.jpg` (id 31) rattaché à `homepage.sections[radio-section].logo` et publié ; repli `RADIO_FALLBACK_LOGO` |
| Version | **0.9.1** · commit `d6d331b` |

## Session : 2026-12-15 · tunnel de commande React, gate et livraison pilotables (P3)

| Domaine | État |
| --- | --- |
| Gate | ✅ `site-config.gateEnabled` (Strapi) → `SITE_GATE` (env) → fermé ; bypass `?preview=taka2026` |
| Tunnel de commande | ✅ `/checkout` React (`CheckoutClient.tsx`), `checkout.html` supprimé |
| Livraison | ✅ `src/config/shipping.ts` source unique, API renvoie standard + express |
| Sécurité | ✅ `/api/commandes` en `410`, dons bornés 1–10 000 € côté serveur |
| Tests | ✅ jest **32/32**, `tsc --noEmit` et `next build` verts |
| Version | **0.9.0** · commit `ca00933` (correctif rendu serveur `269bf37`) |

## Session : 2026-12-15 · contenus éditoriaux dans le CMS (P1-P2)

| Domaine | État |
| --- | --- |
| Pages légales | ✅ lues depuis `legal-page` (Strapi), repli JSON local |
| Identité légale | ✅ `site-config` (`rna`, `siren`, `siret`, `ape`, `legalAddress`) |
| Association / Boutique | ✅ textes et chiffres depuis `page-content` |
| Montants de don | ✅ `don-configs` lus côté serveur (SSR), repli local |
| Politique de téléchargement | ✅ source unique `src/lib/digital-policy.ts` |
| Tests | ✅ jest **28/28**, `tsc --noEmit` et `next build` verts |
| Version | **0.8.0** |

## Session : 2026-12-13 · site takainside.org

| Domaine | État |
| --- | --- |
| Frontend (Next.js 16, App Router) | ✅ production Vercel |
| CMS Strapi 5 (Railway + PostgreSQL) | ✅ en ligne |
| Paiement Stripe (carte, EUR) | ✅ LIVE, parcours testé de bout en bout |
| E-mails transactionnels (Resend) | ✅ domaine vérifié, envois reçus |
| Médias produits (R2 privé → proxy Strapi) | ✅ opérationnel |
| Livraison digitale (token + 3 téléchargements) | ✅ testée (ZIP, SHA-256 vérifié) |
| Site public | 🔒 **gated** — « Site en construction », aperçu `?preview=taka2026` |

---

## 1. Fait

### Boutique et paiements
- Checkout Stripe LIVE validé sans carte réelle (coupon 100 %, boîte jetable) : session → webhook → commande Strapi → e-mail → lien de téléchargement.
- Webhook Stripe idempotent (`await processEvent`, 500 pour forcer le rejeu), `type_livraison` normalisé `digital` → `numerique`.
- KIKOKO : cover + `fichier_numerique` complets, téléchargement fonctionnel.
- Produit digital sans fichier : la fiche affiche désormais **« Bientôt disponible »** et le bouton d'achat est désactivé (garde-fou ajouté le 2026-12-05).

### Contenus et médias
- Bucket R2 privé ; tous les médias passent par le proxy Strapi `GET /api/media/<clé>`.
- Visuels provisoires générés et attachés aux deux produits qui n'avaient pas d'image (T-shirt, Single) — à remplacer par les visuels définitifs.
- `menu-items` : **94 → 19 entrées** (les seeds répétés avaient créé 5 copies de chaque item) ; menu éditable depuis Strapi.
- `config-menus` : collection vide et **non utilisée par le frontend** (le menu vient de `menu-items`) — laissée telle quelle, à supprimer ou documenter dans le CMS.

### SEO et conformité
- `/sitemap.xml` et `/robots.txt` étaient réécrits en HTML par le gate → exemptions ajoutées dans `src/proxy.ts` (également `manifest.webmanifest`, `opengraph-image*`, `apple-icon*`). Vérifié en production : `application/xml` (20 URLs) et `text/plain`.
- Mentions légales complétées : éditeur, siège 1 bd de la Pérouse 13008 Marseille, RNA `W133035692`, SIREN `914 156 666`, SIRET `914 156 666 00010`, APE `9001Z`.
- Section cookies corrigée : plus aucune mention d'« analyse de trafic » (aucun analytics installé), seuls les stockages nécessaires sont décrits.

### Design et accessibilité
- PR #2 (dark mode, visuels, doctrine CTA) **mergée** dans `master`.
- Cibles tactiles 44 × 44 px, un seul CTA plein par groupe, thème sombre sur `html.dark` + `localStorage["taka-theme"]`.
- Page don : réécrite en composant React (`src/app/faire-un-don/DonationForm.tsx`) — montants rendus au SSR donc visibles dès le premier affichage, y compris en navigation client ; moyens de paiement chargés en arrière-plan (timeout 6 s, retry, message + « Réessayer »). L'ancien `public/faire-un-don.html` est supprimé et redirigé en 308.
- Page « Site en construction » : `robots: noindex, nofollow` — Google ne peut pas référencer la page d'attente à la place du site.

### Qualité
- Playwright : **31/31 specs vertes** contre le déploiement de production (boutique, panier, checkout Stripe/FedaPay, dons, formulaires, gate). Trois tests étaient cassés par des sélecteurs obsolètes (glob d'URL sans `**`, téléphone masqué `+229****3333`, catalogue 2024) — corrigés, pas de régression produit.

### Documentation
- `README.md` aligné sur l'état déployé (31 tests, arborescence, page don React, manifest).
- `CHANGELOG.md` remis à jour depuis mai 2026 (versions 0.3.0 à 0.6.0).
- Manifest PWA ajouté (`src/app/manifest.ts` → `/manifest.webmanifest`) : la route exemptée du gate existe désormais réellement.

### E-mails
- `takainside.org` vérifié chez Resend (DKIM + SPF sur le sous-domaine `send`, MX feedback) ; envoi depuis `commandes@takainside.org`.
- Clé `sending_access` restreinte au domaine dans `RESEND_API_KEY`, ancienne clé révoquée.

---

## 2. Reste à faire

| # | Prio | Tâche | Qui |
| --- | --- | --- | --- |
| 1 | 🔴 P0 | **Lever le gate** : passer `SITE_GATE`/condition de `src/proxy.ts` à off pour rendre le site public et indexable. Décision de lancement. | Sam |
| 2 | 🟡 P1 | **Single MC Takin** : `fichier_numerique` vide → produit non vendable (bouton désactivé). Uploader l'audio dans Strapi puis republier. | fichier audio |
| 3 | 🟡 P1 | **T-shirt** : visuel provisoire en place ; remplacer par la photo définitive. | Sam |
| 4 | 🟡 P1 | Search Console : soumettre `https://takainside.org/sitemap.xml` une fois le gate levé. | après lancement |
| 5 | 🟢 P2 | PayPal : routes présentes, clés absentes, aucun bouton affiché → à brancher ou supprimer. | reporté |
| 6 | 🟢 P2 | `page-contents` : 4 entrées seulement ; compléter les textes éditoriaux dans Strapi. | Sam |
| 7 | 🟢 P2 | Seed `config-menus` ou suppression du content-type inutilisé. | — |
| 8 | 🔵 P3 | Renommer `master` → `main` depuis le dashboard Vercel (impossible par API : `productionBranch` non exposé). | dashboard |
| 9 | 🔵 P3 | Tests E2E : rejouer avec `BASE_URL=<déploiement>` à chaque lot (31 specs vertes au 2026-12-05). | — |

---

## 3. Environnement

| Élément | Valeur |
| --- | --- |
| Projet Vercel | `prj_8h5X7oZAbC02gjW6nIxw6rL5bToc` |
| Branche de production | `master` |
| Strapi | `https://taka-inside-production.up.railway.app` (admin `/taka-admin-2026`) |
| Bucket R2 | `taka-inside-digital` (privé) |
| Domaine | `takainside.org` (seul domaine officiel) |
| Gate | `?preview=taka2026` — interrupteur `GATE_ENABLED` dans `proxy.ts` |
| Garde-fou CMS ↔ site | `.github/workflows/cms-reconciliation.yml` (toutes les 3 h, secret de dépôt `STRAPI_API_TOKEN`) → `frontend/scripts/cms-reconciliation.mjs` |
| Conformité commande | ✅ CGV + renoncement numérique, contrôlés côté serveur |

### Variables Vercel (production)

`STRAPI_API_TOKEN`, `NEXT_PUBLIC_STRAPI_API_TOKEN`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
`STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `REVALIDATE_SECRET` (purge `/api/revalidate`, sonde `401` sans secret),
`FEDA_*`, `VERCEL_FORCE_NO_BUILD_CACHE=1`, `VERCEL_TOKEN`.
`EMAIL_FROM` non défini → fallback code `Taka Inside <commandes@takainside.org>`.
`PAYPAL_*` absents (volontairement).

---

## 4. Historique récent

| Date | Commit | Description |
| --- | --- | --- |
| 2026-12-14 | `73747ee` | Accueil : visuel « À propos » replié sur le logo quand `homepage.about-section.image` est vide (plus de cadre « Image association ») |
| 2026-12-13 | `9088ce1` | Docs : vérification automatique README/CHANGELOG (script, hooks git, workflow CI) |
| 2026-12-13 | `d90c49c` | Sécurité : frais de livraison calculés côté serveur (`src/lib/shipping.ts`), source unique affichage/facturation, 5 tests |
| 2026-12-15 | `30f1c65` | Templates d'e-mails centralisés (coque unique, 32 tests) |
| 2026-12-15 | `0cb497d` | P1-P2 : pages légales, identité et contenus éditoriaux pilotés par Strapi ; montants de don SSR ; albums/singles numériques ; docs 0.8.0 |
| 2026-12-13 | `ccfa59f` | Sécurité : prix/noms/types du panier relus dans Strapi, montant affiché vérifié (`409` si écart), soutien borné, 10 tests unitaires |
| 2026-12-13 | `555cd0d` | Docs : procédure d'ajout d'un produit numérique |
| 2026-12-13 | `44465e0` | Conformité : CGV/confidentialité réécrites, acceptation CGV + renoncement numérique au checkout, contrôle serveur |
| 2026-12-13 | `4a15909` | Checkout : message d'erreur CGV lisible, footer mobile sans chevauchement |
| 2026-12-07 | `ca7ee42` | Docs README/CHANGELOG + manifest PWA |
| 2026-12-05 | `0049582` | Don : fournisseurs non branchés filtrés, statut |
| 2026-12-05 | `6cb6a23` | Don : page React native (fin du HTML injecté) |
| 2026-12-05 | `d038bf2` | E2E : sélecteurs corrigés, 30/30 vertes |
| 2026-12-05 | `113fe43` | Garde-fou boutique digitale, a11y don, noindex coming-soon, docs |
| 2026-12-05 | merge PR #2 | Dark mode, visuels produits, doctrine CTA |
| 2026-12-05 | — | Resend : domaine vérifié, 3 envois réels, rotation de clé |
| 2026-12-05 | `9b825a9` | SEO : sitemap et robots exemptés du gate |
| 2026-12-05 | (merge) | Mentions légales complètes (RNA/SIREN/SIRET/siège) |
| 2026-12-04 | `aa8243b` | Livraison des achats digitaux |
| 2026-12-03 | `5cd4991` | Dark mode (branche design) |

---

*Dernière mise à jour : 2026-12-26 — Hermes (profil taka-inside)*
