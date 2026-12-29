# Taka Inside — site officiel

> Dernière mise à jour : 2026-12-29 · Journal des changements : [`CHANGELOG.md`](./CHANGELOG.md)

Site de l'association **Taka Inside (TAKÏN)** — *L'Art au Service de l'Humain*.
Association déclarée loi 1901 · RNA `W133035692` · SIREN `914 156 666` · siège 1 bd de la Pérouse, 13008 Marseille.

- Production : <https://takainside.org>
- CMS (Strapi 5) : <https://taka-inside-production.up.railway.app> · admin sur `/taka-admin-2026`
- Projet Vercel : `prj_8h5X7oZAbC02gjW6nIxw6rL5bToc` (repo `AssoTakin/taka-inside`, branche `master`)

## Stack

| Couche | Techno |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript |
| CMS | Strapi 5 (PostgreSQL, Railway) |
| Paiement | Stripe Checkout (LIVE) — FedaPay Mobile Money (Bénin) |
| E-mails | Resend (`commandes@takainside.org`, domaine vérifié) |
| Médias | Cloudflare R2 **privé**, servis via le proxy Strapi |
| Hébergement | Vercel (auto-deploy sur push `master`) |

## Structure

```
frontend/            Application Next.js
  src/app/           Routes App Router (pages + API)
  src/components/    UI, layout, panier
  src/lib/           Accès Strapi, médias, prix, livraison, gate (`site-gate.ts`)
  src/config/        Paramètres partagés (livraison : poids, pays, tarifs de repli)
  src/components/    UI, layout, panier, tunnel de commande
  src/proxy.ts       Gate « site en construction » (`SITE_GATE` / `site-config.gateEnabled`) + exemptions SEO
  src/app/sitemap.ts Sitemap généré (routes statiques + contenus Strapi)
  src/app/robots.ts  Robots.txt
  src/app/manifest.ts Manifest PWA (/manifest.webmanifest)
  public/            Assets statiques
backend/             Strapi 5 (config, content-types, seed)
scripts/             setup-dev.sh, utilitaires
STATUS.md            État des chantiers et des blocages
CHANGELOG.md         Historique daté des versions
```

## Démarrage local

### Stack complet (Docker)

```bash
./scripts/setup-dev.sh
```

Vérifie Docker et Node 20, crée le `.env` et lance les services :

| Service | Port | Description |
| --- | --- | --- |
| Frontend | 3000 | Next.js (hot reload) |
| Backend | 1337 | Strapi 5 |
| PostgreSQL | 5432 | Base de données |
| pgAdmin | 5050 | Administration PG |

```bash
docker compose up -d --build    # (re)construire et lancer
docker compose logs -f backend  # logs Strapi
docker compose down             # arrêter
docker compose down -v          # arrêter + supprimer les volumes
```

### Frontend seul (CMS de production)

```bash
cd frontend
cp .env.example .env.local     # renseigner les variables
npm ci
npm run dev                    # http://localhost:3000
```

Par défaut le frontend lit **Strapi production** (`NEXT_PUBLIC_STRAPI_API_URL`).
Le fichier `frontend/.env.local` doit au minimum contenir `STRAPI_API_TOKEN`.

### Variables d'environnement (frontend)

| Variable | Rôle |
| --- | --- |
| `NEXT_PUBLIC_STRAPI_API_URL` | URL du CMS (défaut : prod Railway) |
| `STRAPI_API_TOKEN` | lecture serveur du CMS |
| `NEXT_PUBLIC_STRAPI_API_TOKEN` | lecture côté client (champs publics) |
| `STRIPE_SECRET_KEY` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | paiement carte |
| `STRIPE_WEBHOOK_SECRET` | vérification de la signature du webhook Stripe |
| `INTERNAL_EMAIL_SECRET` | secret partagé exigé par `/api/email/send` (en-tête `x-internal-secret`) |
| `RECEIPT_VERIFY_SECRET` | secret HMAC des codes de contrôle imprimés sur les reçus de don ; requis en production |
| `MEDIA_INTERNAL_SECRET` | secret partagé avec Strapi : seul le serveur peut lire un `fichier_numerique` via `/api/media/<clé>` (en-tête `x-media-secret`). Doit être **identique** côté Railway et Vercel |
| `FEDAPAY_SECRET_KEY` | Mobile Money (FedaPay) — clé secrète serveur. Absente → `/api/fedapay/create-transaction` répond `503` |
| `FEDAPAY_WEBHOOK_SECRET` | optionnel : vérification de la signature `X-FEDAPAY-SIGNATURE`. Absent → le webhook est traité sans vérification (le règlement relit de toute façon l'état chez FedaPay) |
| `CRON_SECRET` | jeton exigé par `/api/cron/reconcile-fedapay` (`Authorization: Bearer …`) |
| `RESEND_API_KEY` / `EMAIL_FROM` | e-mails transactionnels |
| `NEXT_PUBLIC_SITE_URL` | URL canonique (`https://takainside.org`) |
| `REVALIDATE_SECRET` | secret partagé exigé par `/api/revalidate` (purge ISR à la demande). Absent → l'endpoint répond `503` (échec fermé) |

> Aucun secret n'est commité. Les valeurs de production vivent dans Vercel → Settings → Environment Variables.
>
> Les identifiants du bucket (`R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) ne sont **pas** des
> variables du frontend : seul Strapi les lit (Railway). Ils ont été retirés du projet Vercel, où aucun code
> ne les lisait. Le frontend se contente de réécrire les URLs R2 héritées vers le proxy `/api/media/<clé>`.
> Toutes les variables secrètes sont en type **Sensitive** (écriture seule) : impossible de les relire, ni
> depuis le dashboard, ni via l'API.

## Scripts

```bash
npm run dev          # dev
npm run build        # build production (à faire passer avant tout commit)
npm run start        # serveur production local
npm run lint         # ESLint
npm run deploy:prod  # build + vercel --prod (vérifier .vercel/project.json avant)
BASE_URL=https://<deploiement>.vercel.app npx playwright test  # 37 tests (hors *-real)
```

## Documentation

Trois fichiers, trois rôles — tenus à jour dans le **même commit** que le code :

- `README.md` — état courant du produit (ce fichier). Chaque modification change sa date « Dernière mise à jour ».
- `CHANGELOG.md` — historique daté ; nouvelle version `## [x.y.z] - AAAA-MM-JJ` et `frontend/package.json` doivent porter le même numéro.
- `STATUS.md` — journal d'exploitation, une ligne datée par livraison avec le SHA.

La vérification est **automatique**, pas déclarative :

```bash
node scripts/check-docs.mjs                  # cohérence version / date / sections
./scripts/install-hooks.sh                   # active les hooks git du dépôt (une fois par clone)
```

- `.githooks/commit-msg` refuse un commit `feat|fix|perf|refactor` qui touche du code sans `CHANGELOG.md` ni `README.md`. Contournement explicite et tracé : `docs: non requis — <raison>` dans le message.
- `.githooks/pre-push` refuse une plage poussée qui contient du code sans aucune modification de `CHANGELOG.md`, `README.md` ou `STATUS.md`.
- `.github/workflows/docs.yml` rejoue les mêmes contrôles sur chaque push et pull request : version `package.json` ≠ dernière version du CHANGELOG, README antidaté ou dans le futur, `[Unreleased]` manquante ⇒ CI rouge.

## Déploiement

1. `npm run build` doit être vert.
2. `git push origin master` → déploiement Vercel automatique (intégration GitHub).
3. Healthcheck obligatoire : `https://takainside.org` (gate) et `?preview=taka2026` (site complet).

**Gate** : le site public affiche « Site en construction » ; l'aperçu complet s'obtient avec
`?preview=taka2026`. Les fichiers SEO (`/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`,
`/opengraph-image*`, `/apple-icon*`) ne sont **jamais** réécrits par le gate.

**Lancement public** : le gate n'est plus une constante de code. Deux niveaux, sans redéploiement :

1. `site-config.gateEnabled` dans Strapi (Content Manager → Site config) — réglage courant ;
2. variable d'environnement `SITE_GATE` (`on` / `off`) — coupe-circuit d'urgence, prioritaire sur le CMS.

La valeur est mise en cache 30 s par instance puis relue : l'ouverture se propage en moins d'une
minute. Si Strapi ne répond pas, le gate reste **fermé** (fail-closed) : mieux vaut « bientôt » qu'un
site à moitié prêt. Rollback : repasser `gateEnabled` à `true` (ou `SITE_GATE=on`).

## Conventions de code

- Couleurs uniquement via les tokens CSS (`var(--color-*)`), jamais de hex en dur.
- Cibles tactiles ≥ **44 × 44 px** (`.tap-link`, `min-h-11`).
- Doctrine CTA : un seul bouton plein par groupe d'actions, le secondaire en contour.
- Un commit = un lot cohérent ; pas de merge sans build vert + vérification visuelle.
- Page de commande : `frontend/src/app/checkout/page.tsx` (rendu serveur, `force-dynamic`) + `components/checkout/CheckoutClient.tsx`. Le formulaire complet est dans le HTML initial ; le panier est relu après hydratation et l'état « panier vide » ne s'affiche qu'une fois `hydrated` vrai. Plus aucun `checkout.html` statique, plus de scripts inline.
- **Conformité commande** : le checkout exige l'acceptation des CGV et, pour tout contenu numérique, une demande d'accès immédiat avec renoncement exprès à la rétractation. Le contrôle est refait côté serveur (`legal.cgvAccepted`, `legal.digitalWaiver`) dans les deux routes de paiement : `400` sinon.
- **Prix relus côté serveur** : `src/lib/cart-pricing.ts` rapproche chaque ligne du panier du catalogue Strapi et réécrit prix, nom et type ; ce que le navigateur envoie n'est jamais facturé. Un total différent de celui affiché renvoie `409` (on ne débite jamais plus que le montant vu). Seul le prix « soutien » reste libre, borné à `prix + soutien_min_supplement`.
- **Politique numérique unique** : la durée de validité des liens vit dans `src/lib/digital-policy.ts` ; e-mails, page `/telecharger`, API et CGV en dérivent. **Il n'y a plus de plafond de téléchargements** : le transfert est reprenable (`Range`) et le lien est désactivé dès qu'un téléchargement complet est vérifié (couverture d'octets stockée dans `commande.etat_telechargements`).
- **Frais de livraison calculés côté serveur** : `src/lib/shipping.ts` lit la grille `zone-livraison` de Strapi (repli local si CMS indisponible) et sert à la fois l'affichage du panier et le montant facturé. Une livraison déclarée par le navigateur qui diffère du calcul serveur est refusée.

**Visuel de la section « À propos »** : il vient du champ `image` du composant `homepage.about-section` dans Strapi. Si ce champ est vide, la page affiche le logo de l'association (`public/images/logo-taka-inside.jpg`) au lieu d'un cadre vide — jamais de placeholder « Image association ». Pour mettre une photo de l'équipe, il suffit de renseigner `image` dans le CMS, aucun redéploiement n'est nécessaire.
- Aucune page d'action ne réinjecte de document HTML via `dangerouslySetInnerHTML` : les scripts inline ne s'exécutent pas dans un `innerHTML` (cause du bug historique de la page don).
- Thème clair par défaut, bascule sombre via `html.dark` + `localStorage["taka-theme"]`.
- **Bouton WhatsApp flottant** (`components/layout/WhatsAppButton.tsx`) : pastille ronde de 56 px, uniquement le logo. Déplaçable au pointeur (souris, doigt, stylet) sur toute la surface, position bornée au viewport et mémorisée dans `localStorage["taka:whatsapp-fab-position"]` ; flèches clavier pour le déplacer, traînée visuelle pendant le glissement (désactivée si `prefers-reduced-motion`). Un glissement n'ouvre jamais le lien : le clic est neutralisé au-delà de 4 px de déplacement. Monté dans `app/layout.tsx`, il est présent sur **toutes** les pages, y compris l'écran « Site en construction » ; `draggable={false}` + blocage de `dragstart` empêchent le glisser-déposer natif du lien de prendre la main sur un poste de travail.

## Contenus pilotés par le CMS

Règle d'arbitrage : **éditorial dans Strapi, structurel et sécuritaire dans le code.**

| Contenu | Source CMS | Repli dans le code |
| --- | --- | --- |
| Mention, CGV, confidentialité | `legal-page` (champ `content` en blocs) | `src/content/legal/*.json` |
| Identité légale (RNA, SIREN, SIRET, APE, siège) | `site-config` (`legalName`, `rna`, `siren`, `siret`, `ape`, `legalAddress`) | `LEGAL_IDENTITY` |
| Chiffres de l'accueil (projets, artistes, années, bénévoles) | `homepage` > `stats-section` > `stat-item` : `source` = `auto` (compteur de la base) ou `manuel` (`value`) | compteurs réels de `src/lib/site-stats.ts` (`getSiteStatsMap()`) |
| Mission, valeurs, CTA, chiffres de l'association | `page-content[association]` | `FALLBACK_MISSION`, `FALLBACK_STATS` |
| Accroche boutique | `page-content[boutique].subtitle` | `DEFAULT_DESCRIPTION` |
| Montants de don | `don-configs` (montant + fréquence) | `[10, 25, 50]` / `[15, 50]` |
| Durée des liens de téléchargement | **code** : `src/lib/digital-policy.ts` | — |
| État d'avancement d'un téléchargement (reprise + révocation) | **donnée** : `commande.etat_telechargements` (JSON, écrit par la route de téléchargement) | — |
| Tarification, livraison | **code** : `cart-pricing*`, `lib/shipping.ts`, `config/shipping.ts` | — |
| Visuel de couverture d'un projet | `projets.image_couverture` (Strapi) | `src/lib/project-cover.ts` (`PROJECT_COVER_FALLBACKS`) |
| Ouverture du site (gate) | `site-config.gateEnabled` (Strapi) | variable `SITE_GATE`, sinon **fermé** |

Mise à jour des contenus CMS par script versionné (jamais de saisie manuelle non tracée) :

```bash
node scripts/seed-legal.mjs            # dry-run ; --apply pour publier les 3 pages légales
node scripts/seed-page-content.mjs     # association + boutique ; --apply pour écrire
node scripts/seed-site-config.mjs      # identité légale + textes du footer ; --apply
```

Les scripts lisent `STRAPI_API_TOKEN` dans l'environnement (`~/.hermes/profiles/taka-inside/.env`
en local) et relisent l'entrée après écriture pour vérifier que les valeurs sont bien appliquées.

### Publier dans Strapi : délai de mise en ligne, purge immédiate

Les pages publiques sont pré-rendues (ISR). Une publication dans Strapi (`publishedAt` posé) est
**immédiatement** visible dans l'API publique, mais la page HTML peut encore servir la version
précédente pendant la fenêtre de revalidation :

- fiche artiste `/label-musical/<slug>` : fenêtre ISR **10 s** (`revalidate = 10` sur la page et sur
  le fetch du CMS) ;
- boutique, pages de contenu : Data Cache Next à **10 s** par défaut (`frontend/src/lib/api.ts`),
  plus une revalidation en arrière-plan (la première visite après l'expiration peut encore
  recevoir la copie précédente, la suivante est à jour) → **≤ 10 s** ;
- pages légales (CGV, mentions, confidentialité) : **30 s** ;
- `sitemap.xml` : 1 h, mais purgé par `/api/revalidate`.

Il n'y a **plus** de cache mémoire par instance : il divergeait d'une instance serverless à
l'autre et rendait les purges partielles.

Pour ne pas attendre, purger tout de suite :

```bash
set -a; source ~/.hermes/profiles/taka-inside/.env; set +a   # REVALIDATE_SECRET
curl "https://takainside.org/api/revalidate?secret=$REVALIDATE_SECRET"
curl "https://takainside.org/api/revalidate?secret=$REVALIDATE_SECRET&path=/label-musical/Sessi"
```

Sans `path`, tout le site est purgé (layout racine) et tout le contenu CMS (tag `strapi`).
Avec `path` (répétable), seules les routes citées sont purgées.

Deux pièges à connaître avant de conclure « la page ne se met pas à jour » :

1. **Brouillon vs publié.** « Enregistrer » dans l'admin Strapi écrit un brouillon ; seul
   « Publier » (ou `publishedAt` non nul) alimente l'API publique. Contrôle :
   `GET /api/artistes?status=draft` doit montrer les mêmes valeurs que la version publiée.
2. **Casse du slug.** Les slugs du CMS sont capitalisés (`Sessi`, `Bmg-yari`) et **toutes** les
   recherches par slug passent par `filters[slug][$eqi]` (insensible à la casse) + `normalizeSlug()`
   : `/label-musical/sessi`, `/boutique/KIKOKO` et `/CONTACT` répondent `200` au lieu de `404`.
   Routes concernées : `label-musical/[slug]`, `boutique/[slug]`, `projets/[slug]`,
   `(pages)/[slug]` (page-contents), `legal-pages`, plus l'API `benevole`.

### Modifier les textes « par défaut » du site (sans déploiement)

Les messages de liste vide et les surtitres de section sont des champs Strapi, pas du code. Dans l'admin Strapi (`https://taka-inside-production.up.railway.app/admin`), **Content Manager** :

| Texte affiché | Où l'éditer |
| --- | --- |
| « Actualités du label » (surtitre) | **Page Label Musical** → `actualitesSectionEyebrow` |
| « Aucune actualité pour le moment. Revenez bientôt ! » | **Page Label Musical** → `actualitesEmptyText` |
| « Artistes du label » (surtitre) | **Page Label Musical** → `artistsSectionEyebrow` |
| « Aucun artiste pour le moment. Revenez bientôt ! » | **Page Label Musical** → `artistsEmptyText` |
| « Aucun produit disponible pour le moment. » | **Page Content** → entrée `boutique` → `emptyText` |

Champ vide = texte par défaut du code (comportement identique à avant). Une fois rempli, le changement est visible en ≤ 10 s, ou immédiatement via `/api/revalidate`. Les **actualités** elles-mêmes ne sont pas un texte : ce sont des entrées de la section *Actualités* du single type **Page Label Musical** (bouton « Add an entry ») — tant qu'il n'y en a aucune, c'est le message vide qui s'affiche.

### Garde-fou automatique : réconciliation CMS ↔ site

Une régression sur cette chaîne (cache, casse, contenu non publié) se voit en une commande :

```bash
cd frontend && npm run check:cms        # SITE_URL=http://localhost:3000 pour tester un build local
```

Le script (`frontend/scripts/cms-reconciliation.mjs`) parcourt **tous** les contenus publiés de
`artistes`, `produits`, `projets` et `page-contents`, et pour chacun vérifie que :

- la page répond `200` ;
- le texte du contenu (`nom` / `titre` / `title`) figure dans le HTML servi ;
- la variante en **MAJUSCULES** du slug répond aussi `200` (sonde de casse) ;
- le brouillon n'est pas plus récent que la publication (sinon « Publish » n'a pas été cliqué) ;
- `/api/revalidate` sans secret répond `401`.

Code de sortie `1` au premier écart. Il tourne aussi **tout seul toutes les 3 heures** via
`.github/workflows/cms-reconciliation.yml` (secret de dépôt `STRAPI_API_TOKEN`) : une régression
casse le workflow et laisse une trace datée dans l'onglet Actions, au lieu d'attendre qu'un
visiteur s'en aperçoive. `STRICT_DRAFT=1` transforme un brouillon non publié en échec.

## CMS — types de contenu

`produits`, `projets`, `artistes`, `page-contents`, `site-config`, `menu-items`, `commandes`, `legal-page`, `don-configs`, `dons`, `email-template` (voir §« Modèles d'e-mail éditables »).
`site-config.gateEnabled` (booléen, défaut `true`) ouvre ou referme le site sans redéploiement.
Les médias sont uploadés dans Strapi (bucket R2 privé) et exposés via `/api/media/*` ;
le frontend ne contacte jamais `*.r2.cloudflarestorage.com`.

Un produit digital **sans fichier** (`fichier_numerique` vide) ne doit jamais être achetable :
la page produit affiche « Bientôt disponible » et le bouton est désactivé.

### Ajouter un produit numérique (procédure vérifiée)

1. **Uploader les deux médias** dans *Content Manager → Media Library* :
   - l'archive livrée (`.zip`, `.mp3`…) → elle ira dans `fichier_numerique` ;
   - la jaquette (`.jpg`/`.png`, paysage) → elle ira dans `image`.
   Les fichiers sont stockés dans le bucket R2 privé et servis par le proxy `/api/media/<clé>`.
   Les objets référencés par un champ `fichier_numerique` sont **refusés en direct** (`403`) : seul
   le serveur, porteur de l'en-tête `x-media-secret`, peut les lire.
   Éviter espaces et accents dans les noms de fichiers. Référence testée : archive de 124 Mo acceptée.
2. **Créer l'entrée `produits`** avec : `titre` (le slug se génère depuis le titre), `prix`,
   `devise` = EUR, **`type` = `digital`** (ou `album`/`single` : ces trois valeurs déclenchent
   le renoncement à la rétractation et la livraison du fichier — `merch`/`ticket` restent physiques),
   `description`, `image` (jaquette), **`fichier_numerique`** (l'archive), `quantite_disponible` = -1
   pour un stock illimité. `activer_soutien` permet le prix libre au-dessus du montant affiché ;
   le plancher de ce prix libre est `prix + soutien_min_supplement` (défaut 5 €).
3. **Publier**. En admin, « Enregistrer » ne suffit pas : sans `publishedAt`, le produit reste
   invisible en boutique et absent du sitemap. Via l'API REST, un `POST /api/produits` publie
   immédiatement (envoyer `"publishedAt": null` pour créer un brouillon).
4. **Vérifier la fiche** : `/boutique/<slug>?preview=taka2026` doit afficher le prix et un bouton
   « Ajouter au panier » actif, sans « Bientôt disponible ». Le garde-fou
   `unavailable = isDigital && !hasDigitalFile` s'appuie sur `fichier_numerique` peuplé.
5. **Vérifier le tunnel** : panier → `/checkout?preview=taka2026` → cases CGV + renoncement
   numérique → paiement. Contrôler ensuite la réception de l'e-mail et le lien
   `/telecharger/<token>` : téléchargement **reprenable** (`Range`), archive contenant le fichier
   **et le reçu PDF**, lien refusé (`410`) une fois le téléchargement complet vérifié.
6. **Délais** : la fiche produit est en ISR (`revalidate = 60`) et le sitemap en `revalidate = 3600`
   — la nouvelle URL apparaît sans redéploiement, en moins d'une heure.

Testé le 2026-12-13 : création et suppression d'un produit via l'API (token `STRAPI_API_TOKEN`)
répondent `200`/`204` ; `GET /api/media/kikoko_244a63e187.zip` répond `200 application/zip`.
Un produit publié devient facturable sans redéploiement : le prix est lu dans Strapi à chaque commande.

Testé le 2026-12-22 (0.9.9) avec un vrai paiement de 1 € remboursé : le webhook crée la commande
(`statut=paye`), l'e-mail part et `/api/telecharger/<token>` sert le fichier. Deux pièges corrigés
à cette occasion :
- `/paiement/confirmation` doit rester un **composant serveur** qui rend `SiteLayout` — `Header` et
  `Footer` sont asynchrones ; les importer depuis une page `'use client'` provoque l'erreur React
  #482 et la page d'erreur globale juste après le paiement.
- `/api/telecharger/[token]` doit résoudre le produit par `documentId` (les lignes de commande
  stockent cet identifiant), avec repli sur l'`id` numérique.

## Livraison numérique (reprise et révocation)

Le lien `/telecharger/<token>` (et sa route `/api/telecharger/<token>`) applique quatre règles :

1. **Fichier payant jamais public.** `backend/src/api/media/controllers/media.ts` refuse deux familles
   d'objets sans l'en-tête `x-media-secret` (comparé à `MEDIA_INTERNAL_SECRET`) : tout objet
   référencé par un champ `fichier_numerique`, **et tout fichier d'un format vendu** (`.zip`, `.mp3`,
   `.m4a`, `.wav`, `.flac`, `.aac`, `.ogg`, `.mp4`, `.m4v`). Le bucket R2 reste privé ; le proxy
   Strapi ne sert plus de contenu payant à un navigateur. La seconde règle couvre les fichiers
   **remplacés** : retirer une archive d'un produit (nouvelle version uploadée, ancienne détachée)
   la rendait auparavant publique, la protection étant déduite des seules références en base.
   Seules les images restent publiques — pour publier un audio ou une archive, le déposer sur un
   autre support. Échec fermé : si la vérification Strapi échoue, seules les images passent.
2. **Reprise.** Le proxy média et la route de téléchargement parlent `Range` (`206` +
   `Content-Range`, `416` sur plage invalide, `Accept-Ranges: bytes`). Une coupure réseau ne coûte
   que les octets manquants ; le navigateur reprend là où il s'est arrêté.
3. **Reçu dans l'archive.** Chaque téléchargement sert une archive **ZIP** contenant le fichier
   acheté **et** `RECU-COMMANDE-<n>.pdf`, généré à la volée (`src/lib/receipt.ts`, PDF A4 sans
   dépendance, WinAnsi pour les accents et `€`). Pour une archive ZIP source, l'entrée est ajoutée
   **sans décompresser** : `src/lib/zip-append.ts` copie l'en-tête local et les données, recopie le
   répertoire central tel quel (les offsets précédents ne bougent pas) et écrit la nouvelle entrée
   plus l'EOCD. Le plan de tranches est déterministe, donc la reprise `Range` reste valide à l'octet.
4. **Lien tué après un téléchargement complet.** La route enregistre les plages d'octets réellement
   transmises dans `commande.etat_telechargements` (JSON : `{version, fichiers:{<documentId>:
   {taille, plages, termine_le, tentatives, crc32}}}`). Dès que la couverture atteint la taille
   totale, `termine_le` est posé et toute nouvelle requête répond `410`. `nombre_telechargements`
   n'est plus qu'un journal de tentatives, sans effet bloquant.
5. **Commande multi-contenus.** `fichiersNumeriques()` résout **tous** les produits numériques du
   panier (dédupliqués par `documentId`) ; la page `/telecharger/<token>` affiche un lien par
   fichier (`?f=<documentId>`) et la route sert chacun avec son propre plan d'archive, son propre
   reçu et son propre état — terminer un fichier ne ferme que celui-là. L'aperçu `?meta=1` renvoie
   la liste complète avec taille et date de complétion.

Limites connues : le plan suppose une archive ZIP classique (pas de ZIP64 ni de commentaire EOCD) ;
les fichiers non ZIP sont emballés via `planWrap` après calcul du CRC32 en flux, une fois par
commande. Les archives livrées doivent être propres : `__MACOSX/`, `.DS_Store` ou `._*` issus d'un
export macOS sont visibles par l'acheteur, les retirer avant l'upload.

Testé le 2026-12-22 sur l'archive réelle de KIKOKO (127 022 330 octets, 14 entrées, `__MACOSX/`
retiré et nom de piste corrigé) : archive livrée valide (`zipfile.testzip()` → `None`), reçu présent
et lisible, morceau audio identique à l'octet.

## E-mails

Resend, domaine `takainside.org` vérifié (DKIM + SPF sur le sous-domaine `send`).
Envoi depuis `commandes@takainside.org` via `/api/email/send`. Le SPF racine ne doit
jamais être remplacé, uniquement fusionné.

`/api/email/send` est une route **interne** : elle exige l'en-tête `x-internal-secret`
égal à `INTERNAL_EMAIL_SECRET` (comparaison en temps constant) et répond `401`
sinon. Elle est appelée par `frontend/src/lib/mailer.ts` (`sendTransactionalEmail`),
qui injecte le secret côté serveur, valide l'adresse du destinataire et **retourne
`false`** quand Resend refuse l'envoi. Sans `INTERNAL_EMAIL_SECRET`, la route refuse
tout envoi (échec fermé) : elle ne peut pas devenir un relais ouvert.

### Modèles d'e-mail éditables (CMS)

Les textes des e-mails transactionnels vivent dans Strapi, pas dans le code :
content-type **`email-template`** (`/admin` → Content Manager → Modèle d'e-mail).

| Champ | Rôle |
| --- | --- |
| `cle` | identifiant technique, unique (`don-merci`) — le code cherche par cette clé |
| `objet` | objet du mail, variables autorisées |
| `preheader` | texte d'aperçu affiché par les clients mail |
| `titre` | titre H1 du mail |
| `corps` | **blocs riches** (paragraphes, listes, citations) — c'est ici qu'on met en forme |
| `boutonTexte` / `boutonUrl` | bouton d'action optionnel |
| `signature` | ligne de signature en bas |
| `actif` | décocher pour revenir au texte de repli du code |

Modifier un modèle prend effet **sans redéploiement** (cache de 60 s côté Next).
Variables disponibles dans tous les champs texte :
`{{prenom}}`, `{{nom}}`, `{{email}}`, `{{montant}}`, `{{montant_xof}}`, `{{date}}`,
`{{methode}}`, `{{frequence}}`, `{{numero_recu}}`, `{{lien_site}}`, `{{lien_projets}}`.

`frontend/src/lib/rich-blocks.ts` convertit les blocs en HTML **compatible clients
mail** (styles en ligne, aucune grille ni flexbox) et en version texte brut. Si le
CMS est indisponible ou si le modèle est vide, `frontend/src/lib/donation-email.ts`
utilise son texte de repli : une panne du CMS ne bloque jamais un remerciement.
Le modèle `don-merci` est créé au premier démarrage du backend (bootstrap) ; le
supprimer ne casse rien, le repli prend le relais.

### Reçu fiscal joint au mail de remerciement

Chaque don payé envoie le remerciement **et** un reçu fiscal PDF en pièce jointe
(`RECU-DON-TI-AAAA-NNNNN-TAKA-INSIDE.pdf`), généré par `frontend/src/lib/don-receipt.ts`
sur les primitives PDF de `receipt.ts` (aucune dépendance). L'en-tête porte le logo
de l'association, embarqué en JPEG base64 dans `frontend/src/lib/taka-logo.ts` (pas de
lecture de `public/` au runtime : ce dossier n'est pas garanti dans le bundle
serverless). Le document porte les
mentions du Cerfa 11580\*05 : organisme (SIRET, RNA, siège), qualité d'organisme
d'intérêt général (art. 200 et 238 bis du CGI), donateur, date et forme du versement,
montant en chiffres **et en toutes lettres**, taux de 66 % et limite de 20 % du
revenu imposable, signature de l'organisme. Le numéro `{{numero_recu}}` affiché dans
le mail est celui du PDF.

La génération échoue **sans bloquer** le remerciement : l'e-mail part quand même,
et l'échec est journalisé (`[Dons] Génération du reçu PDF impossible`). Les pièces
jointes transitent par `sendTransactionalEmail({ attachments })` → `/api/email/send`
(`filename`, `content` en base64, `contentType`).

#### Vérifier l'authenticité d'un reçu

Le reçu n'est **pas** signé au sens eIDAS (aucun certificat) : il porte un **code de
contrôle** calculé par `frontend/src/lib/receipt-verification.ts` —
`HMAC-SHA256(numéro de reçu | montant à 2 décimales)` avec `RECEIPT_VERIFY_SECRET`,
tronqué à 8 caractères Crockford (affiché `7K2M-9XQF`) — imprimé sur la ligne
« Contrôle d'authenticité : https://takainside.org/verifier-recu — code … ».

La page publique `/verifier-recu` (formulaire → `POST /api/verifier-recu`) recherche la
fiche `dons` par `numero_recu` dans Strapi, **recalcule** le code et compare en temps
constant. Réponse : montant, date, nom abrégé du donateur — jamais l'e-mail ni l'adresse
postale. Un faux reçu, même avec un numéro recopié d'un reçu réel, est rejeté. La route
est limitée à 12 vérifications par minute et par IP.

Sans `RECEIPT_VERIFY_SECRET`, `buildVerificationCode` lève : `donations.ts` attrape
l'erreur et envoie le reçu **sans** le code (remerciement prioritaire), mais la
vérification ne peut alors rien valider. La variable est donc requise en production.

## Paiements

Deux prestataires, un seul chemin de vérité : **l'état d'un paiement est toujours
relu auprès du prestataire**, jamais déduit d'un paramètre d'URL.

### Stripe (carte)

- Checkout Session créée par `/api/create-checkout-session` (boutique **et** dons).
- `success_url` contient `session_id={CHECKOUT_SESSION_ID}` ; `/paiement/confirmation`
  appelle `/api/verify-checkout-session` et n'affiche « payé » que si Stripe le dit.
- Un don exige **e-mail et nom** (`400` sinon) : sans destinataire, pas de reçu.
- Un paiement carte émet **deux** événements (`checkout.session.completed` et
  `payment_intent.succeeded`) : seul le premier enregistre le don, le second s'efface
  dès que le PaymentIntent provient d'une session Checkout. Une fiche par paiement,
  donc un seul numéro de reçu.
- Dons mensuels : `mode=subscription`, `subscription_data.metadata` porte le
  contexte, et chaque `invoice.paid` crée une fiche don.

### FedaPay (Mobile Money, Bénin)

- `/api/fedapay/create-transaction` exige `FEDAPAY_SECRET_KEY` (sinon `503`) et
  embarque dans `custom_metadata` tout ce qu'il faut pour livrer : type
  (`don`/`commande`), identité, produits, livraison.
- Retour de paiement : `GET /api/fedapay/verify?tx=<id>` — relit `GET
  /v1/transactions/:id` et déclenche le règlement.
- Webhook : `POST /api/webhooks/fedapay`, signature `X-FEDAPAY-SIGNATURE`
  (HMAC-SHA256 du corps brut, secret `FEDAPAY_WEBHOOK_SECRET`). Optionnel :
  la page de retour et le cron suffisent à encaisser correctement.
- Filet de sécurité : `GET /api/cron/reconcile-fedapay` (en-tête `Authorization:
  Bearer $CRON_SECRET`), planifié dans `frontend/vercel.json`. Il reprend les
  transactions `pending` et les règle.
- `frontend/src/lib/fedapay-settlement.ts` est le **point unique** de règlement
  (don ou commande), partagé par ces trois entrées ; la création de commande est
  factorisée dans `frontend/src/lib/order-fulfillment.ts`.
- **Pièges de l'API FedaPay** (vérifiés en live, pas déduits) : les champs se
  passent **à la racine** du corps (`{description, amount, currency:{iso}, …}`) —
  l'enveloppe `{transaction:{…}}` renvoie `400 — Paramètre manquant currency` ;
  `POST /v1/transactions/:id/token` renvoie `{token, url}` et c'est `url`
  (`https://process.fedapay.com/<token>`) qui est l'adresse de paiement ;
  `api.fedapay.com` est derrière Cloudflare (échecs `502` passagers → deux
  reprises dans `lib/fedapay.ts`, message `503` dédié ensuite) ; `POST
  /v1/webhooks` **refuse la clé d'API** (« Impossible d'authentifier
  l'utilisateur ») : l'URL `https://takainside.org/api/webhooks/fedapay` doit
  être déclarée dans le **tableau de bord FedaPay**, et elle l'est —
  **webhook `#12912`, « Tous les événements », actif depuis le 2026-12-28**,
  réception vérifiée dans les logs Vercel (`transaction.created` → `200`).
  `merchant_reference` est **unique** : un `POST /v1/transactions` rejoué avec
  la même référence répond `400 — merchant_reference … n'est pas disponible`,
  et `GET /v1/transactions` sans `/search` répond `400 — obsolète` (utiliser
  `GET /v1/transactions/search?merchant_reference=…`). Toute la liste paginée
  passe par `/v1/transactions/search?per_page=…`, y compris le cron de
  réconciliation `0 6 * * *` (le filtre `status` y est ignoré).
  FedaPay désactive un webhook après 10 échecs : laisser l'option
  « Désactiver le webhook lorsque l'application génère des erreurs » **OFF**.
  Le point de terminaison ne traite que la famille `transaction.*` ; les autres
  événements sont acquittés puis ignorés (leur `entity.id` n'est pas une
  transaction). Le secret de signature se révèle par webhook (Workbench →
  Webhooks → « Click to reveal », distinct en test et en live) et se recopie
  dans `FEDAPAY_WEBHOOK_SECRET` ; il reste facultatif, le règlement relisant
  toujours l'état réel chez FedaPay.
- Don **mensuel** : carte bancaire uniquement. FedaPay n'encaisse que des
  paiements unitaires ; `/api/fedapay/create-transaction` répond `400` sur un
  don `mensuel` et le sélecteur masque Mobile Money dans ce mode.

## Webhook Stripe

- URL unique : `https://takainside.org/api/webhooks/stripe` — événements
  (`checkout.session.completed`, `payment_intent.succeeded`,
  `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted`).
- Un **seul** endpoint doit être actif sur cette URL. Un endpoint pointant vers un
  autre chemin (`/webhooks/stripe`) reçoit la page HTML du site et échoue
  silencieusement : le supprimer.
- Rotation du secret : créer le nouvel endpoint dans Stripe (le secret n'est
  affiché qu'à la création), remplacer `STRIPE_WEBHOOK_SECRET` dans Vercel,
  redéployer, vérifier par un `POST` signé, puis supprimer l'ancien endpoint.

## Images et partage social

- `frontend/public/og-image.png` / `.jpg` : carte Open Graph 1200×630 servie à
  `/og-image.jpg`, utilisée par défaut quand `site-config.ogImage` (Strapi) est vide.
  La remplacer, pas la supprimer : sans elle, `og:image` renvoie du HTML et les
  aperçus de partage cassent.
- Ne jamais annoncer un logo carré comme une image 1200×630 : les plateformes
  recadrent et l'aperçu devient illisible.
- Le proxy « site en construction » exclut `/og-image*`, `/apple-touch-icon.png`,
  `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` : sans cette exception,
  ces fichiers renvoient la page de garde en `text/html` et cassent les robots
  comme les aperçus de partage.

## Suivi

L'état détaillé (fait / en cours / bloqué) est tenu dans [`STATUS.md`](./STATUS.md).
L'historique daté des versions est dans [`CHANGELOG.md`](./CHANGELOG.md) ; toute évolution
significative (fonctionnalité, configuration, procédure) met à jour les deux fichiers.

## Tarifs de livraison

Les frais sont calculés côté serveur à partir des zones `zone-livraisons` de Strapi
(base + prix au kilo), jamais depuis le navigateur. Les zones France ont été alignées
sur les tarifs La Poste 2026 (Colissimo domicile 500 g : 7,59 €) : standard
4 400 XOF + 1 500 XOF/kg, express 9 000 XOF + 1 500 XOF/kg. Le Mobile Money n'est
proposé que pour une livraison en zone UEMOA (BJ/TG/CI) — ailleurs FedaPay ne peut
pas encaisser.
