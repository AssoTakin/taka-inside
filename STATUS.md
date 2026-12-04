# 🏳️ STATUS — Taka Inside

## 📅 Session: 2026-06-04
## 👤 Agent: Hermes (conversation avec Sam)
## 🎯 Action: Conversion universelle EUR + déploiement production

---

## 1. ✅ INFRASTRUCTURE DÉPLOIÉE

| Service | Plateforme | URL | Statut |
|---------|-----------|-----|--------|
| **Frontend** | Vercel | `https://frontend-rgnbnot1u-sam-takas-projects.vercel.app` | ✅ En ligne |
| **Backend API** | Railway | `https://taka-inside-production.up.railway.app` | ✅ Opérationnel |
| **Base de données** | PostgreSQL (Railway) | Interne | ✅ Connectée |
| **Stockage fichiers** | Cloudflare R2 | `taka-inside-digital` | ✅ Privé (streaming serveur) |
| **Domaine** | takainside.org | Vers Vercel | ✅ Actif |

---

## 2. 💶 SYSTÈME DE DEVISE (EUR)

### Helper `frontend/src/lib/price.ts`

| Fonction | Rôle | Heuristique |
|----------|------|-------------|
| `toEUR(amount)` | Conversion FCFA → EUR | `amount > 100` = FCFA (÷ 655.957), sinon EUR brut |
| `formatPrice(amount)` | Affichage `fr-FR` avec `€` | 2 décimales si < 1€, sinon 0 |
| `toEURCents(amount)` | Conversion → centimes EUR pour Stripe | `Math.round(toEUR(amount) * 100)` |
| `formatPriceRawFCFA(amount)` | Affichage FCFA brut | Dons/livraisons (non utilisé actuellement) |

**Taux fixe :** `1 EUR = 655.957 FCFA` (taux CFAO)

### Prix affichés actuellement

| Produit | Prix brut Strapi | Affichage EUR |
|---------|-----------------|---------------|
| T-Shirt Taka Inside | 25 | **25 €** |
| Ticket Festival Taka 2025 | 15 | **15 €** |
| KIKOKO (Album digital) | 2500 | **3,81 €** |

---

## 3. ✅ FRONTEND (Next.js 16.2.6 + Tailwind v4)

### Pages (22 routes)

| Route | Type | API |
|-------|------|-----|
| `/` | SSR + SSG | `projets`, `artistes` |
| `/projets` | SSR | `projets` |
| `/projets/[slug]` | SSG dynamique | `projets/${slug}` |
| `/label-musical` | SSR | `artistes` |
| `/label-musical/[slug]` | SSG dynamique | `artistes/${slug}` |
| `/boutique` | SSR + API Route | `produits` via `/api/produits` |
| `/boutique/[slug]` | SSG dynamique | fiche produit |
| `/checkout` | Statique | Panier client-side |
| `/commande/[commandeId]` | SSR | `commandes` |
| `/faire-un-don` | Statique | Stripe, FedaPay |
| `/paiement/confirmation` | Statique | — |
| `/association` | Statique | — |
| `/radio` | Statique | — |
| `/contact` | Statique + API | POST `/api/contact` |
| `/devenir-benevole` | Statique | — |
| `/conditions-generales-vente` | Statique | — |
| `/mentions-legales` | Statique | — |
| `/politique-confidentialite` | Statique | — |

### Routes API internes (11)

| Route | Méthode | Fonction |
|-------|---------|----------|
| `/api/produits` | GET | Proxy Strapi + fallback mock + résolution image absolue |
| `/api/create-payment-intent` | POST | Stripe payment intent (centimes EUR, currency=eur) |
| `/api/fedapay/create-transaction` | POST | FedaPay transaction (XOF) |
| `/api/paypal/create-order` | POST | PayPal order (USD) |
| `/api/paypal/capture-order` | POST | PayPal capture |
| `/api/webhooks/stripe` | POST | Webhook Stripe (création commande) |
| `/api/commandes` | POST | Création commande Strapi |
| `/api/livraison/calcul` | GET | Calcul frais livraison |
| `/api/telecharger/[token]` | GET | Streaming R2 direct (AWS SDK v3) |
| `/api/contact` | POST | Envoi formulaire |
| `/api/email/send` | POST | Envoi email (Resend) |

---

## 4. ✅ BACKEND (Strapi v5.47.0)

### Content-types (9)

| Content-type | Items | Description |
|--------------|-------|-------------|
| `projet` | 4 | Projets de l'association |
| `artiste` | 2 | DJ Kenza, MC Takin |
| `produit` | 3 | T-Shirt, Ticket, KIKOKO |
| `commande` | 0 | Commandes boutique |
| `categorie-produit` | 0 | Catégories |
| `benevole` | 0 | Formulaires bénévoles |
| `don` | 0 | Dons enregistrés |
| `page-content` | 0 | Contenus CMS |
| `config-menu` | 0 | Menus |

### Champs produit

- `titre`, `prix`, `description`, `type` (`merch`/`ticket`/`digital`)
- `image` (média upload Strapi — servi par le proxy `GET /api/media/<clé>` depuis R2)
- `url_telechargement` (obsolète : le lien de téléchargement est généré par commande)
- `fichier_numerique` (média Strapi du fichier livré — **source de vérité** de la livraison)
- `slug` (URL SEO)

---

## 5. 💳 PAIEMENTS

| Provider | Statut | Devise API | Remarque |
|----------|--------|-----------|----------|
| **Stripe** | ✅ LIVE | `eur` (centimes) | Compte `kwabo@takainside.org` |
| **FedaPay** | ✅ Configuré | `xof` (FCFA) | Mobile Money — API opérationnelle |
| **PayPal** | 🔲 Non activé | `usd` | Structure présente, clés manquantes |

---

## 6. 🖼️ STOCKAGE & MÉDIAS

| Ressource | Solution | Statut |
|-----------|----------|--------|
| Images Strapi | Cloudflare R2 (`taka-inside-digital`) via proxy Strapi `GET /api/media/<clé>` | ✅ Réparé (03/12/2026) |
| Image KIKOKO | `frontend/public/images/kikoko-cover.jpg` + média R2 | ✅ Asset statique Vercel |
| Fichiers digitaux | Cloudflare R2 via `fichier_numerique` → proxy Strapi | ✅ Livraison réparée (03/12/2026) |
| Uploads futurs | R2 via API Strapi (S3 provider, `baseUrl = <PUBLIC_URL>/api/media`) | ✅ Opérationnel |

**Chaîne du correctif (03/12/2026)** : bucket R2 privé (400) → proxy lecture `backend/src/api/media/{controllers,routes}/media.ts` (SDK S3, credentials serveur, `Cache-Control: immutable`) → `baseUrl` dans `backend/config/plugins.ts` pour que tout nouvel upload reçoive une URL `/api/media/...` → côté frontend `src/lib/media.ts#toPublicMediaUrl()` réécrit les URLs héritées `*.r2.cloudflarestorage.com`.
**Piège** : Strapi n'accepte que `GET/POST/PUT/PATCH/DELETE/ALL` dans une route — une route `HEAD` fait échouer le démarrage (`Invalid route config`), d'où un premier déploiement en 502.

---

## 7. 🔑 STACK TECHNIQUE

| Couche | Techno | Version |
|--------|--------|---------|
| Frontend | Next.js | 16.2.6 |
| Frontend | React | 19.2.4 |
| Frontend | Tailwind CSS | v4 |
| Frontend | TypeScript | ^5 |
| Backend | Strapi | 5.47.0 |
| Backend | Node.js | 22.22.3 |
| Base de données | PostgreSQL | 15 |
| Paiements | Stripe | ^22.2.0 |
| Paiements | FedaPay | API v1 |
| Stockage | Cloudflare R2 | AWS SDK v3 |

---

## 8. 📋 TODO RESTANT

> Vérifié le 2026-12-04. Le chantier design suit son propre tableau : `CHANTIER-DESIGN.md`.

| # | Priorité | Tâche | Blocage |
|---|----------|-------|---------|
| 1 | 🔴 P0 | **Site public gated** : `takainside.org` sert « Site en construction » via `src/proxy.ts` (bypass `?preview=taka2026`). Aucune page réelle n'est visible ni indexable. Décision de lancement à prendre. | Sam |
| 2 | 🟡 P1 | Médias produits : visuels provisoires versionnés dans `frontend/public/images/produits/` (T-shirt et Single = **produits à finaliser**, pas de vrai visuel disponible). Stockage Strapi **réparé** (proxy R2). Reste : remplacer les visuels dès réception | assets produits |
| 3 | 🟡 P1 | Single MC Takin : `type: digital` mais `fichier_numerique` vide → achat sans livraison | fichier audio |
| 4 | ✅ | Flux d'achat digital réparé et vérifié : commande créée par le webhook (`362b8f4`), token → `/api/telecharger/<token>` → ZIP 127 028 626 octets, SHA-256 identique à la source (`20077a02…b5399`) | — |
| 5 | 🔴 P0 | **E-mails transactionnels hors service** : la clé `RESEND_API_KEY` de Vercel renvoie 401 et `takainside.org` n'est pas vérifié dans Resend (aucun domaine déclaré). Confirmation d'achat, contact et bénévolat échouent donc tous. DNS chez Hostinger (`orbit/horizon.dns-parking.com`) : ajouter le domaine dans Resend puis les enregistrements DKIM/SPF. | Sam (Resend + Hostinger) |
| 6 | 🟢 P2 | Activer PayPal (besoin `PAYPAL_CLIENT_ID` + `PAYPAL_SECRET`, absents des env Vercel) | Sam |
| 7 | 🟢 P2 | Seed `page-contents` (4 entrées OK) et `config-menus` (collection **vide**) | — |
| 8 | 🟢 P2 | R2 : bucket privé → domaine custom public (optionnel, perf) ; le proxy Strapi suffit fonctionnellement | Cloudflare (session navigateur requise) |
| 9 | 🔵 P3 | Renommer `master` → `main` : bloqué, Vercel n'expose pas `productionBranch` en API (les pushes sur `main` partaient en preview). Renommage annulé, à faire depuis le dashboard Vercel. | dashboard Vercel |
| 10 | ✅ | `tsc --noEmit` : 0 erreur depuis `d52daa5` | — |
| 11 | ✅ | **Mode sombre complet** (PR #2, branche `design/dark-mode`) : tokens, bascule 44 px, pages statiques, menu mobile corrigé. Attente de merge. | Sam |
| 12 | ✅ | Builds Vercel : `next/font/google` remplacé par `next/font/local` (woff2 variable auto-hébergés) + `VERCEL_FORCE_NO_BUILD_CACHE=1` — les échecs « queries have exactly one entry » ne bloquent plus les déploiements. | — |

---

## 9. 🔐 SECRETS (à ne PAS commiter)

| Secret | Localisation | Statut |
|--------|-------------|--------|
| `STRIPE_SECRET_KEY` | Vercel env + local `.env` | ✅ Configuré |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Vercel env | ✅ Configuré |
| `FEDAPAY_SECRET_KEY` | Vercel env | ✅ Configuré |
| `RESEND_API_KEY` | Vercel env | ❌ **401 « API key is invalid »** — à régénérer (domaine `takainside.org` également non vérifié dans Resend) |
| `R2_ACCESS_KEY_ID` | Vercel env | ✅ Configuré |
| `R2_SECRET_ACCESS_KEY` | Vercel env | ✅ Configuré |
| `R2_ENDPOINT` | Vercel env | ✅ Configuré |
| `RAILWAY_TOKEN` | GitHub Secrets | ✅ Configuré |
| `VERCEL_TOKEN` | `/tmp/vercel_token.txt` | ✅ Configuré |
| `PAYPAL_CLIENT_ID` | — | 🔲 Manquant |
| `PAYPAL_SECRET` | — | 🔲 Manquant |

---

## 10. 📝 HISTORIQUE RÉCENT

| Date | Commit | Description |
|------|--------|-------------|
| 2026-06-04 | `42b28d4` | Conversion universelle EUR — boutique, panier, checkout, commande, dons, CGV, API Stripe en centimes EUR |
| 2026-06-04 | `23d6769` | Image KIKOKO hébergée localement dans `public/images/` |
| 2026-06-04 | `e44a174` | Fiche produit SSG + liens "En savoir plus" |
| 2026-06-04 | `dad50ed` | Images fixes + formatPrice EUR sur cartes produits |
| 2026-06-03 | (multiples) | Streaming R2, variables d'env Vercel, fix build |
| 2026-06-30 | `46f9fd0` | fix(homepage) Projets en vedette : pattern slug-based local image + Strapi + fallback logo (cf CHANGELOG.md) |
| 2026-06-30 | (debug) | Investigation SSL YR2 sur takainside.org (cf docs/RAPPORT_SSL.md) |

---

*Dernière MAJ : 2026-12-03*
*URL production : https://takainside.org (canonical) + https://frontend-kx2bq6oer-sam-takas-projects.vercel.app (Vercel)*
*Commit actuel : `a2f6b21` (branche `design/doctrine-pass-lot5`, PR #1)*

