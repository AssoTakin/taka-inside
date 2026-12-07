# CHANGELOG

Toutes les modifications notables du projet Taka Inside sont documentées ici.

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
versions selon [Semantic Versioning](https://semver.org/lang/fr/).

## [Unreleased]

Aucune modification en attente : `master` est déployé telle quelle sur `takainside.org`.

## [0.6.0] - 2026-12-07

### Ajouté
- Manifest d'application web (`src/app/manifest.ts` → `/manifest.webmanifest`) : nom, icônes, `display: standalone`, couleurs de thème. Le gate ne réécrit pas cette route.
- `CHANGELOG.md` remis à jour depuis mai 2026 ; `README.md` aligné sur l'état réel (31 tests E2E, arborescence, page don).

### Modifié
- README : date de dernière mise à jour, lien vers ce journal, structure (`manifest.ts`, `CHANGELOG.md`) et conventions (aucun HTML injecté sur les pages d'action).

## [0.5.1] - 2026-12-05

### Corrigé
- **Page de don incomplète au premier affichage** : la route injectait `public/faire-un-don.html` via `dangerouslySetInnerHTML` ; les `<script>` inline ne s'exécutant pas, montants et moyens de paiement n'apparaissaient qu'après un rechargement complet.
- Remplacée par un composant React natif (`DonationForm.tsx`) : les 6 montants sont rendus côté serveur, les moyens de paiement sont chargés en arrière-plan (timeout 6 s, une relance, message + « Réessayer »). Test de non-régression sur la navigation client.
- `public/faire-un-don.html` supprimé ; `/faire-un-don.html` redirige en 308 vers `/faire-un-don`. `cancel_url` Stripe alignée sur la nouvelle page.
- Les fournisseurs de paiement non branchés (PayPal) ne produisent plus de bouton mort : `mapCode()` renvoie `null` et ils sont filtrés.

## [0.5.0] - 2026-12-05

### Ajouté
- Identité légale complète dans les mentions légales (RNA, SIREN, SIRET, siège, APE) et section cookies (aucun analytics).
- Garde-fou produit digital : un produit sans `fichier_numerique` affiche « Bientôt disponible » et n'est pas achetable.
- E-mails transactionnels Resend opérationnels (`commandes@takainside.org`, domaine vérifié) ; l'API vérifie la réponse Resend au lieu d'annoncer un succès.
- Livraison des achats digitaux : le fichier réel est servi via un jeton, plus de clé devinée.
- Sitemap dynamique (20 URLs) et `robots.txt` générés par Next.js ; `noindex, nofollow` sur la page « site en construction ».

### Modifié
- Les fichiers SEO (`/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/opengraph-image*`, `/apple-icon*`) ne sont jamais réécrits par le gate.
- Polices Inter et Space Grotesk auto-hébergées (fin des builds fragiles).
- Schéma `commandes` aligné sur le webhook Stripe (poids, facturation, type numérique).

### Corrigé
- URLs média R2 héritées réécrites vers le proxy Strapi (`/api/media/*`) ; le bucket reste privé.
- Route média en GET uniquement (Strapi refuse HEAD).
- Sélecteurs E2E obsolètes (globs d'URL, téléphone masqué, catalogue) corrigés — **31 specs vertes**.

## [0.4.0] - 2026-12-03

### Ajouté
- Doctrine de design (lots 1 à 13) : échelle typographique, rayons, boutons, `SectionRoot`/`SectionHeader`/`RastaLine`, cartes projet uniformes, icônes SVG.
- Mode sombre complet via tokens sémantiques et `ThemeProvider` (bascule `html.dark`, `localStorage["taka-theme"]`).
- Cibles tactiles ≥ 44 × 44 px sur la navigation, focus visible, respect de `prefers-reduced-motion`.
- Sitemap et `robots.txt` durcis ; slugs inconnus en vrai 404 ; `/panier` redirige vers la boutique.

### Modifié
- Couleurs exclusivement via `var(--color-*)` ; un seul bouton plein par groupe d'actions, secondaires en contour.
- Héros homogènes sur les pages intérieures ; titres et métadonnées SEO dédoublonnés.

## [0.3.0] - 2026-10-26

### Ajouté
- En-têtes de sécurité dont une Content-Security-Policy.
- Page Label Musical : ancres internes, grille configurable, section actualités toujours rendue.
- Revalidation ISR (60 s) pour refléter les modifications Strapi.

### Modifié
- Checkout : le type produit (digital/physique) est conservé lors d'un soutien à prix libre.
- `vercel.json` explicite le framework Next.js ; déploiement CLI redondant supprimé (auto-deploy GitHub).

## Archive — fonctionnalités antérieures (avant 0.3.0)

### Ajouté
- Conversion universelle FCFA → EUR (`formatPrice()`, taux 655,957) ; Stripe reçoit des centimes EUR.
- Téléchargement des albums via `/api/telecharger/[token]` (streaming R2).
- Fiche produit SSG `/boutique/[slug]` (image, description, badge « ALBUM DIGITAL »), fallback visuel KIKOKO local.
- Tests Jest + React Testing Library (`lib/api.ts`) et scénarios E2E Playwright.
- CI/CD GitHub Actions sur `master`, `main`, `develop`.

### Corrigé
- Panier, checkout, commande et dons affichaient des FCFA au lieu d'EUR ; Stripe créait des paiements en XOF.
- Images produits en 404 (URLs relatives Strapi sur filesystem éphémère Railway ; bucket R2 privé).

## [0.2.0] - 2026-05-31

### Ajouté
- Tests Jest + Playwright, tests unitaires `lib/api.ts`, 9 scénarios E2E.

### Corrigé
- Workflows CI/CD déclenchés sur `master`/`main`/`develop`.

## [0.1.1] - 2026-05-30

### Corrigé
- Cohérence des couleurs et libellés des CTA de la page d'accueil.

## [0.1.0] - 2026-05-30

### Ajouté
- Next.js 16 + Tailwind CSS 4, Strapi 5, 17 pages, 6 routes API, 9 content-types.
- Intégrations Stripe, FedaPay (PayPal reporté) et script de seed.

[Unreleased]: https://github.com/AssoTakin/taka-inside/compare/v0.2.0...master
[0.6.0]: https://github.com/AssoTakin/taka-inside/compare/v0.2.0...master
[0.2.0]: https://github.com/AssoTakin/taka-inside/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/AssoTakin/taka-inside/compare/v0.1.0...v0.1.1
