# Taka Inside — site officiel

> Dernière mise à jour : 2026-12-13 · Journal des changements : [`CHANGELOG.md`](./CHANGELOG.md)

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
  src/lib/           Accès Strapi, médias, prix, livraison
  src/proxy.ts       Gate « site en construction » (interrupteur `GATE_ENABLED`) + exemptions SEO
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
| `STRIPE_WEBHOOK_SECRET` | vérification du webhook |
| `FEDA_API_KEY` / `FEDA_*` | Mobile Money (optionnel) |
| `RESEND_API_KEY` / `EMAIL_FROM` | e-mails transactionnels |
| `NEXT_PUBLIC_SITE_URL` | URL canonique (`https://takainside.org`) |

> Aucun secret n'est commité. Les valeurs de production vivent dans Vercel → Settings → Environment Variables.

## Scripts

```bash
npm run dev          # dev
npm run build        # build production (à faire passer avant tout commit)
npm run start        # serveur production local
npm run lint         # ESLint
npm run deploy:prod  # build + vercel --prod (vérifier .vercel/project.json avant)
BASE_URL=https://<deploiement>.vercel.app npx playwright test  # 37 tests (hors *-real)
```

## Déploiement

1. `npm run build` doit être vert.
2. `git push origin master` → déploiement Vercel automatique (intégration GitHub).
3. Healthcheck obligatoire : `https://takainside.org` (gate) et `?preview=taka2026` (site complet).

**Gate** : le site public affiche « Site en construction » ; l'aperçu complet s'obtient avec
`?preview=taka2026`. Les fichiers SEO (`/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`,
`/opengraph-image*`, `/apple-icon*`) ne sont **jamais** réécrits par le gate.

**Lancement public** : une seule ligne, `const GATE_ENABLED = true;` dans `frontend/src/proxy.ts`.
Passer à `false`, commit, push → Vercel redéploie (≈ 1 min) et `takainside.org` devient public et
indexable. Rollback : remettre `true` et redéployer.

## Conventions de code

- Couleurs uniquement via les tokens CSS (`var(--color-*)`), jamais de hex en dur.
- Cibles tactiles ≥ **44 × 44 px** (`.tap-link`, `min-h-11`).
- Doctrine CTA : un seul bouton plein par groupe d'actions, le secondaire en contour.
- Un commit = un lot cohérent ; pas de merge sans build vert + vérification visuelle.
- Pages panier, checkout et dons en `force-dynamic` (jamais de rendu dépendant d'un fetch au premier paint).
- **Conformité commande** : le checkout exige l'acceptation des CGV et, pour tout contenu numérique, une demande d'accès immédiat avec renoncement exprès à la rétractation. Le contrôle est refait côté serveur (`legal.cgvAccepted`, `legal.digitalWaiver`) dans les deux routes de paiement : `400` sinon.
- Aucune page d'action ne réinjecte de document HTML via `dangerouslySetInnerHTML` : les scripts inline ne s'exécutent pas dans un `innerHTML` (cause du bug historique de la page don).
- Thème clair par défaut, bascule sombre via `html.dark` + `localStorage["taka-theme"]`.

## CMS — types de contenu

`produits`, `projets`, `artistes`, `page-contents`, `site-config`, `menu-items`, `commandes`.
Les médias sont uploadés dans Strapi (bucket R2 privé) et exposés via `/api/media/*` ;
le frontend ne contacte jamais `*.r2.cloudflarestorage.com`.

Un produit digital **sans fichier** (`fichier_numerique` vide) ne doit jamais être achetable :
la page produit affiche « Bientôt disponible » et le bouton est désactivé.

## E-mails

Resend, domaine `takainside.org` vérifié (DKIM + SPF sur le sous-domaine `send`).
Envoi depuis `commandes@takainside.org` via `/api/email/send`. Le SPF racine ne doit
jamais être remplacé, uniquement fusionné.

## Suivi

L'état détaillé (fait / en cours / bloqué) est tenu dans [`STATUS.md`](./STATUS.md).
L'historique daté des versions est dans [`CHANGELOG.md`](./CHANGELOG.md) ; toute évolution
significative (fonctionnalité, configuration, procédure) met à jour les deux fichiers.
