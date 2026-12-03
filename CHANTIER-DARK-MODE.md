# Chantier dark mode — Taka Inside

Statut : **reporté hors de la PR #1** (lots 5-7). Le lot 6 livré dans la PR #1 ne contient
que les **tokens sémantiques de couleur** (neutres en mode clair, aucun changement visuel).

## Pourquoi le dark mode a été retiré de la PR #1

Le lot 6 avait ajouté un `ThemeProvider`, un `ThemeToggle` dans le header, la classe `.dark`
et une règle `@media (prefers-color-scheme: dark)`. Résultat : les navigateurs en thème
sombre recevaient un site à moitié converti, avec des textes clairs sur des cartes blanches
(titres de projets illisibles). Le dark mode n'est pas un simple inversement de palette :
chaque section colorée (hero noir, bandeau radio jaune, CTA rouge/vert, footer) doit être
auditée séparément pour le contraste AA.

Décision : **une PR = un sujet**. La PR #1 reste sur typographie + tokens + micro-interactions,
le dark mode devient un chantier dédié.

## État actuel du code

- `globals.css` : palette sémantique en `:root` uniquement, aucun bloc sombre.
- `.surface-dark` : classe utilitaire qui éclaircit `--color-muted` pour les conteneurs
  `bg-[var(--color-foreground)]`. Elle est appliquée aux sections noires (header, footer,
  heroes, CTA) et sert aussi de base au futur thème sombre.
- `--color-muted: #6E6E68` (4.6:1 sur crème, AA texte courant).
- `ThemeProvider.tsx` et `ThemeToggle.tsx` ont été supprimés (à recréer proprement).

## Ce qu'il reste à faire (PR dédiée)

1. **Recréer le provider** avec un script inline dans `<head>` pour éviter le flash de thème
   (FOUC) et poser `class="dark"` avant l'hydratation.
2. **Définir les tokens sombres** dans `html.dark` : background `#0F0F0E`, card `#171716`,
   foreground `#F2F0EB`, border `#2A2A26`, muted `#A9A9A3`.
3. **Auditer section par section** : hero (noir → noir profond), bandeau radio jaune
   (conserver jaune, texte noir), CTA rouge/vert (vérifier le contraste du texte),
   footer, cards, formulaires, tableaux, états `hover`/`focus`/`disabled`.
4. **Composants à variantes** : `SectionRoot` doit exposer `cream`/`black` en version
   sombre ; `SectionHeader` accent `black`/`white` à remapper.
5. **Images et logos** : prévoir une variante claire du logo si nécessaire.
6. **Tests** : captures Playwright clair/sombre sur les 6 pages clés + vérification des
   ratios de contraste (script Python ou `axe-core`).
7. **Toggle** : persistance `localStorage` (`taka-theme`), respect de
   `prefers-color-scheme` par défaut, `aria-label` explicite.

## Pièges rencontrés (à ne pas répéter)

- `bg-white`, `text-taka-gray`, `text-taka-black` codés en dur : tout doit passer par
  `var(--color-*)`, sinon le thème sombre casse silencieusement.
- `text-white` sur un fond `bg-taka-yellow` devient invisible si on remplace `text-white`
  par `var(--color-background)` : les sections colorées gardent leurs couleurs explicites.
- Les variables CSS **s'héritent** : on peut donc surcharger `--color-muted` sur un
  conteneur sombre (`.surface-dark`) plutôt que de dupliquer les classes.
- Ne jamais activer `prefers-color-scheme: dark` tant que toutes les pages ne sont pas
  converties : c'est ce qui a produit les régressions signalées.

## Rollback

La PR #1 ne contient aucun code de thème sombre : rien à rollback. Le tag
`pre-doctrine-2026-12-01` reste le point de retour du chantier design global.

## Livraison (branche `design/dark-mode`, commit `9b14a4a`)

Implémenté :

- tokens `--color-inverse` / `--color-inverse-foreground` : surfaces qui restent
  sombres dans les deux thèmes (hero, footer, boutons pleins) ;
- `html.dark` redéfinit 13 tokens sémantiques + `--color-success` (#4ADE80) et
  `--color-danger` (#FF8095) éclaircis pour rester AA sur fond sombre ;
- `text-taka-red` / `text-taka-green` / `text-taka-blue` éclaircis en sombre,
  **sauf** à l'intérieur d'une surface `bg-taka-yellow` ou `.hero` (rouge de marque) ;
- `ThemeToggle` 44 × 44 px dans le header (desktop et mobile), `aria-pressed`,
  persistance `localStorage["taka-theme"]`, classe posée avant le premier paint
  par un script inline dans `layout.tsx` (pas de flash) ;
- `.prose` (contenu Strapi) recoloré via les variables `--tw-prose-*` ;
- pages statiques hors pipeline Tailwind (`public/checkout.html`,
  `public/faire-un-don.html`) : `public/static-dark.css` + `public/theme-init.js`
  partagés, avec leur propre bascule dans l'en-tête.

Choix assumés :

- **thème clair par défaut**, on ne suit pas encore `prefers-color-scheme` :
  un utilisateur en OS sombre ne bascule pas automatiquement. À activer quand
  l'audit contraste sera automatisé (voir plus bas) ;
- images et logos inchangés (le logo est déjà sur fond sombre) ;
- `.surface-dark` garde ses valeurs propres, indépendantes du thème.

Vérifié le 2026-12-03 sur le déploiement Vercel `frontend-p5iutdayl-…` :
bascule 44 × 44 px, persistance après rechargement, page statique alignée sur le
thème du site, 10 pages capturées en clair et en sombre.

Reste à faire : audit contraste automatisé (`axe-core`), activation de
`prefers-color-scheme`, variante claire du logo si un jour le header s'éclaircit.
