# AUDIT-DESIGN-2026-12-01 — Audit global design Taka Inside

Date : 2026-12-01
Mandat : refonte design sous doctrine commune `design-doctrine`
Url auditée : `https://takainside.org/?preview=taka2026` (bypass coming-soon)
Outil : Playwright 1440×900 + 390×844, métriques DOM mesurées.
Repo : `/root/taka-inside`, branche `design/doctrine-pass`, rollback tag `pre-doctrine-2026-12-01`.

---

## 1. Mesures transversales

### Police / graisses
- `layout.tsx` charge `Space_Grotesk` en 400/500/600/700 et `Inter` en 300-700.
- **Constat réel** : seuls les poids 600 et 700 de Space Grotesk passent à `loaded` ; les classes demandent `font-bold` (700), donc c'est cohérent, mais les graisses 400/500 ne sont pas utilisées sur le chemin critique. Le fallback `Inter` est chargé mais quasiment jamais utilisé : `body` est `font-body` (=Inter) mais tous les titres sont `font-display`. Inter n'apparaît que sur les formulaires (don, bénévole).

### Échelle typographique mesurée
| Page | h1 | h2 | h3 |
|---|---|---|---|
| home | 72 px / 700 | 30 px / 700 | 20 px / 700 |
| projets | 48 px / 700 | — | — |
| projet-detail | 96 px / 700 | — | — |
| boutique | 48 px / 700 | 24 px / 700 | 14 px / 600 |
| produit-detail (404) | 96 px / 700 | — | — |
| label | 72 px / 700 | 36 px / 700 | 20 px / 700 |
| association | 48 px / 700 | 36 px / 700 | 20 px / 700 |
| contact | 48 px / 700 | 24 px / 700 | — |
| don | 40 px / 700 | — | 20 px / 700 |
| paiement | 30 px / 700 | — | — |
| bénévole | 48 px / 700 | — | — |

**Problème** : aucune échelle fixe. Le ratio saute de 48→24→14, puis 72→30→20, puis 96 sans médiation.

### Rayons de bordure
- Valeurs collectées : `8px`, `12px`, `16px`, `50%`, `3.35544e+07px` (= `rounded-full` Tailwind, i.e. `9999px`).
- **Problème** : 4 rayons sur le même site. `rounded-full` n'est utilisé que pour le badge du hero et les petits indicateurs. Il faut le supprimer ou le cantonner à un usage unique (pictogrammes).

### Couleurs réellement utilisées (top)
- Fond : `#F5F3EF` crème, `#0A0A0A` noir hero/sections.
- Texte : `#0A0A0A` noir, `#8A8A8A` gris, `#FFFFFF` blanc.
- Accent : `#E5B800` jaune, `#C41E3A` rouge, `#1B8A3A` vert.
- **Problème** : le rouge sert à la fois statut « urgent », CTA secondaire « Soutenir 💛 » (décrit en rouge dans le DOM) et signal. Le vert sert aux CTA d'action importante (`Envoyer`, `Je fais un don`, `Rejoindre`). Le jaune sert à CTA primaire, badge, sélection, scrollbar, focus. Le noir sert aux boutons principaux. => **Quatre couleurs de CTA différentes**, pas de hiérarchie univoque.

### Mouvement
- `globals.css` définit 7 keyframes : `spin-slow`, `pulse-ring`, `equalizer`, `bounce-subtle`, `shimmer`, `glow-pulse`, `float-note`.
- Aucune media-query `prefers-reduced-motion` dans `globals.css`.
- **Constat** : 11 éléments animés minimum sur la home (pulse badge, spin logo radio, animations au scroll implicites).

---

## 2. Par page

### `/` — Accueil

**Forces**
1. Hero sombre aligné à gauche, h1 72 px, sans centrage ni dégradé artificiel.
2. Palette stricte noir/crème/jaune/rouge/vert ; contraste `#0A0A0A` sur `#E5B800` ≈ 10:1.
3. Sections clairement délimitées, espacement vertical cohérent (~96 px).

**Défauts**
- **P0 — Émojis comme icônes** : 6 boutons/liens contiennent des emojis (`Soutenir 💛`, `Bénévolat 🌱`) sur la page d'accueil.
  - Preuve : DOM audité `[{"text":"Soutenir 💛"}, {"text":"Bénévolat 🌱"}]` répété 3 fois.
- **P0 — Hiérarchie d'actions absente** : ligne de 3-4 actions de même poids visuel (`En savoir plus →`, `Soutenir`, `Bénévolat`).
  - Preuve : `cta_buttons` montre `En savoir plus` sans fond, `Soutenir 💛` sans fond couleur rouge, `Bénévolat 🌱` sans fond.
- **P0 — Quatre couleurs de CTA** : jaune (header), vert (don), rouge (soutenir), noir (boutique/contact).
  - Preuve : `cta_buttons` capture : `bg: rgb(229,184,0)`, `bg: rgb(27,138,58)`, `bg: rgba(0,0,0,0)`+`color: rgb(196,30,58)`, `bg: rgb(10,10,10)`.
- **P1 — Rayons multiples** : 8 px, 12 px, 16 px, `rounded-full` (badge).
  - Preuve : `border_radius: ['8px', '3.35544e+07px', '12px', '16px']`.
- **P1 — Échelle typo incohérente** : h1 72, h2 30, h3 20. Ratio h1/h2 = 2.4, h2/h3 = 1.5.
- **P1 — Animations sans `prefers-reduced-motion`** : badge `animate-pulse`, logo radio probablement `animate-spin-slow`.
- **P2 — `font-weight: 700` résolu par Space Grotesk 700** : OK, mais Inter 300 est chargé inutilement.
- **P2 — 36 petites cibles tactiles** (< 44×44 px) sur la home, principalement liens sociaux et tags.

### `/projets` — Liste des projets

**Forces**
1. Grille lisible, images de taille homogène.
2. Cartes avec statut coloré clair (vert/jaune/rouge/gris).

**Défauts**
- **P0 — Même défaut emoji + hiérarchie** : `Soutenir 💛`, `Bénévolat 🌱` répétés 8 fois.
- **P0 — Tags CMS bruts + métadonnées en vrac** : statut + tags + dates en 12-14 px gris, sans regroupement visuel.
  - Preuve : cartes projet affichent statut + ligne de tags en gris clair (#8A8A8A).
- **P1 — Trois cartes, trois ratios d'image** : hauteur d'image variable, la rangée ne lit pas comme une série.
- **P1 — Troncature brute** : titres ou descriptions coupés au milieu des mots (`Un eco…`, `directi…`).
- **P2 — h1 48 px / h2 absent** : la page n'a pas de sous-titre structurant.

### `/projets/[slug]` — Détail projet

**Forces**
1. Hero visuel fort, h1 96 px.
2. Image en pleine largeur, mise en page centrée.

**Défauts**
- **P1 — h1 96 px sans échelle de secours** : le ratio par rapport au corps est > 6, risque en zoom 200 %.
- **P1 — 23 petites cibles tactiles** : liens de navigation, tags.
- **P2 — 0 section `<section>` détectée** : structure sémantique faible (uniquement `<main>` ou `<div>`).
- **P2 — Métadonnées dupliquées** : titre de page `Projet | Taka Inside | Taka Inside`.

### `/boutique` — Catalogue

**Forces**
1. Cartes produits compactes, prix lisibles.
2. Hiérarchie h1/h2/h3 présente.

**Défauts**
- **P0 — h3 à 14 px / graisse 600** : trop petit pour un titre de produit, proche du corps.
- **P1 — CTA unique par carte** mais le style diffère de celui de `/projets` (pas de bouton, juste une carte cliquable).
- **P1 — Page haute seulement 1487 px** : contenu dense, manque d'air.

### `/boutique/[slug]` — Produit (slug testé `t-shirt-taka`)

**Forces**
1. Page 404 cohérente avec le reste du site.

**Défauts**
- **P0 — Produit non trouvé** : le slug de test du brief ne correspond pas à un produit réel. Cela empêche l'audit du détail produit.
  - Action : auditer avec le premier produit réel du CMS une fois le slug connu, ou ajuster le plan pour ne pas bloquer.
- **P1 — Titre 404 à 96 px** : message d'erreur dramatisé, pas de CTA visible d'après la capture.

### `/label-musical`

**Forces**
1. Échelle typo plus riche : h1 72 / h2 36 / h3 20.
2. Section artistes avec lecteur audio.

**Défauts**
- **P0 — Animations multiples sans reduced-motion** : égaliseur, notes flottantes, halos.
- **P1 — Titre dupliqué** : `Label Musical | Taka Inside | Taka Inside`.
- **P1 — 23 petites cibles tactiles** : lecteur audio, liens sociaux.
- **P2 — Images très légères** (2 images seulement), la page fait 2642 px de haut principalement en texte.

### `/association`

**Forces**
1. Histoire en sections, chiffres clés (stats).
2. Palette respectée.

**Défauts**
- **P1 — CTA vert et jaune en concurrence** : bouton "Je fais un don" vert vs header jaune.
- **P1 — Stats sans animation reduced-motion** : chiffres animés probablement.
- **P2 — 20 couples couleur/texte différents** : trop de micro-variations.

### `/contact`

**Forces**
1. Formulaire clair, labels visibles.
2. Bouton d'envoi noir/blanc contrasté.

**Défauts**
- **P1 — Bouton d'envoi en hauteur 48 px** : ok, mais les champs ont `border-radius: 12px` tandis que le bouton a `12px` aussi — cohérent, mais pas avec le reste du site (`8px`).
- **P1 — 28 petites cibles tactiles**.
- **P2 — Pas de feedback d'état** : pas de message de succès/erreur visible sans JS.

### `/faire-un-don`

**Forces**
1. Choix montants clairs, toggle ponctuel/mensuel.
2. Bouton principal noir/blanc.

**Défauts**
- **P0 — Typographie hors système** : h1 utilise `-apple-system, BlinkMacSystemFont` au lieu de Space Grotesk. Cette page n'hérite pas des variables de police.
  - Preuve : `h1.fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`.
- **P0 — Animations_count = 12** : plus que les autres pages, probablement due aux animations de sélection de montant.
- **P1 — Header réduit** : navigation tronquée (`Accueil`, `Boutique`, `Faire un Don`), pas de lien vers projets/label.
- **P2 — `lineHeight` h1 = 60 px pour 40 px de texte** : interligne trop large.

### `/paiement`

**Forces**
1. Page fonctionnelle, formulaire de paiement.

**Défauts**
- **P0 — Titre de page en minuscule** : `paiement | Taka Inside` au lieu de `Paiement | ...`.
- **P1 — h1 30 px** : plus petit que les autres pages de conversion.
- **P2 — Navigation standard complète** alors que la page est dans un flux transactionnel ; distrait l'utilisateur.

### `/devenir-benevole`

**Forces**
1. Formulaire complet, cases d'engagement claires.
2. CTA principal vert visible.

**Défauts**
- **P0 — Typographie hors système** : h1 utilise `Inter` au lieu de Space Grotesk.
  - Preuve : `h1.fontFamily: 'Inter, "Inter Fallback", system-ui, sans-serif'`.
- **P1 — Titre dupliqué** : `Devenir Bénévole | Taka Inside | Taka Inside`.
- **P1 — 34 petites cibles tactiles**.

---

## 3. Synthèse P0 / P1 / P2

| # | Problème | Pages | Impact | Effort |
|---|---|---|---|---|
| 1 | Émojis comme icônes | home, projets | Très haut | Faible |
| 2 | Hiérarchie CTA manquante | home, projets | Très haut | Moyen |
| 3 | Quatre couleurs de CTA | global | Très haut | Moyen |
| 4 | Typographie hors système | don, bénévole | Haut | Faible |
| 5 | `prefers-reduced-motion` absent | global | Haut | Faible |
| 6 | Rayons multiples | global | Moyen | Faible |
| 7 | Échelle typo incohérente | global | Moyen | Moyen |
| 8 | Métadonnées/tags en vrac | projets, projet-detail | Moyen | Moyen |
| 9 | Petites cibles tactiles | global | Moyen | Faible |
| 10 | Titres de page dupliqués/erronés | projet-detail, label, bénévole, paiement | Faible | Faible |

---

## 4. Verdict doctrine

Étape 1 (référence) : partielle — le travail s'appuie sur une identité existante mais sans référence externe formalisée.
Étape 2 (système explicite) : non franchie — pas d'échelle typo fixée, pas de hiérarchie de couleurs sémantique, pas de rayon unique.
Étape 3 (signature unique) : à moitié — la rasta-line est présente mais pas structurée comme langage de section.
Étape 4 (craft skill) : en cours — ce document est le résultat.
Étape 5 (preuve) : en cours — captures et mesures ci-jointes.

Rendu actuel : **soigné mais générique**, template premium plutôt qu'identité Taka Inside.
