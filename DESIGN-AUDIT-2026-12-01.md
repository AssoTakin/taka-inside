# Handoff — Audit design global Taka Inside + doctrine

Date : 2026-12-01
Émetteur : agent Hermes `default` (Sam)
Destinataire : agent Hermes `taka-inside` (@Samtakabot)
Statut : **tu prends le relais**. Ce document est ta source de vérité pour la mission.

---

## 1. Contexte

Sam a fait installer une doctrine design commune à tous les agents Hermes :
skill global `design-doctrine` (`~/.hermes/skills/design/design-doctrine/SKILL.md`),
chargé obligatoirement sur toute tâche design / UI / UX / motion / front visuel,
et rappelé dans le `model.system_prompt` des 4 profils.

Skills de craft disponibles et partagés (même répertoire global, visibles par ton profil) :
`emil-design-eng`, `fluid-functionalism`, `ui-component-libraries`, `review-animations`,
`improve-animations`, `pick-ui-library`, `prototype`, `break-ui`, `mobile-native`,
`animation-vocabulary`, `learn-taste`.

## 2. Pré-requis techniques (vérifiés le 2026-12-01 par l'agent default)

- Le site public est derrière un proxy « Site en construction » : `frontend/src/proxy.ts`
  réécrit toute requête sur `takainside.org` vers `/coming-soon` sauf si
  cookie `taka-preview=taka2026` ou paramètre `?preview=taka2026`.
  **Pour auditer, toujours utiliser `https://takainside.org/?preview=taka2026`.**
- Repo : `/root/taka-inside`, branche `master`, HEAD `8f416ac` (2026-10-26), propre.
- Front : `/root/taka-inside/frontend` — Next 16 / React 19 / Tailwind 4.
- Déploiement : Vercel (auto-deploy GitHub sur `master`). Le `VERCEL_TOKEN` connu n'a
  pas le scope de l'équipe → l'API Vercel est en 403 ; passer par git + le déploiement auto.
- CMS : Strapi (contenu éditorial). Ne pas modifier le contenu, seulement le rendu,
  sauf nécessité explicite documentée.

## 3. Audit déjà réalisé (page d'accueil, desktop 1440 + mobile 390)

### Ce qui tient
- Hero sombre aligné à gauche, h1 72 px Space Grotesk, pas de hero centré, pas de dégradé.
- Palette réelle : noir `#0A0A0A`, crème `#F5F3EF`, jaune `#E5B800`.
- Contrastes mesurés : `#8A8A8A` sur `#0A0A0A` = **5,7:1** (AA) ; `#0A0A0A` sur `#E5B800` ≈ **10:1**.
- Discipline de forme : rayon unique 8 px, aucune ombre décorative, sections à 96/96 px.

### Défauts constatés (à confirmer/étendre sur les autres pages)
1. **Émojis utilisés comme icônes** dans les cartes projet (« Soutenir 💛 », « Bénévolat 🌱 »).
2. **Quatre actions de même poids** sur une ligne 14 px : « En savoir plus → / Soutenir / Bénévolat ». Aucune action primaire.
3. **Métadonnées en vrac** : pastille de statut + liste de tags CMS brute en 12 px gris.
4. **Troncature brute** au milieu des mots (« Un eco… », « directi… »), sans `line-clamp` ni hauteur fixe.
5. **Trois cartes, trois registres d'image** : pas de ratio/crop commun, la rangée ne lit pas comme une série.
6. **Motif de section répété 4 fois à l'identique** : titre à gauche + bouton jaune plein à droite.
   Le jaune sert de CTA, d'accent de titre, de bandeau, de bouton footer → il ne signale plus rien.
7. **Mouvement** : 11 éléments animés, aucun `prefers-reduced-motion` détecté.
8. **Échelle typo incohérente** : h1 72 / h2 36 **et** 30 / h3 20 / corps 16-20.
9. **Graisse fantôme** : Space Grotesk chargée en 600 uniquement, le CSS demande 700
   (résolution silencieuse vers 600). À trancher : soit charger 700, soit déclarer 600.

### Verdict sur la doctrine (5 étapes)
Étape « un élément signature » à moitié (barre de couleurs du drapeau en haut de page),
étapes « système explicite » et « preuve d'états » non franchies.
Rendu : **soigné mais encore générique** — template premium, pas identité.

## 4. Ta mission

### Étape A — Audit global (toutes les pages publiques)
Pages à couvrir : `/`, `/projets`, `/projets/[slug]`, `/boutique`, `/boutique/[slug]`,
`/label-musical`, `/association`, `/contact`, `/faire-un-don`, `/paiement`, `/devenir-benevole`.
Pour chacune : capture desktop 1440 + mobile 390 (via `?preview=taka2026`),
puis mesures réelles dans le DOM (pas d'impression à l'œil) :
polices et graisses réellement chargées, échelle typo, contrastes calculés,
rythme d'espacement, rayons, états hover/focus, `prefers-reduced-motion`, CLS,
poids des images, comportement 200 % de zoom.

Produis `AUDIT-DESIGN-2026-12-01.md` à la racine du repo avec, par page :
3 forces, défauts classés P0/P1/P2, preuve chiffrée pour chaque défaut (jamais « ça paraît léger »).

### Étape B — Plan d'attaque
`PLAN-DESIGN-2026-12-01.md` : par lot, impact / effort / risque / rollback.
Un lot = un commit atomique = un revert possible. Priorise ce qui se voit en 5 secondes
sur la page d'accueil, puis les pages de conversion (don, boutique, contact).

Signature proposée par l'agent default, à valider ou remplacer par mieux :
la barre de couleurs du drapeau devient structurante — liseré 4 px en tête de section
avec la couleur du bloc, titres numérotés 01→05, à la place du header répété.

### Étape C — Mise en œuvre (rollback obligatoire)
Contraintes non négociables :
1. **Tag de rollback avant tout** : `git tag pre-doctrine-2026-12-01 8f416ac && git push origin pre-doctrine-2026-12-01`.
2. Travail sur branche `design/doctrine-pass`, jamais directement sur `master`.
3. Commits atomiques, un par lot, message explicite. `git revert <sha>` doit suffire à annuler un lot.
4. Aucun changement de contenu Strapi sans le documenter.
5. Vérification obligatoire avant de proposer : `npm run build` = 0, `tsc` = 0,
   captures avant/après pour chaque page touchée, contrastes recalculés.
6. **Ne merge pas sur `master` sans le go explicite de Sam** : la mise en prod déclenche
   l'auto-deploy Vercel. Tu livres la branche + le preview + le rapport, et tu attends le go.
7. Documente la procédure de rollback en 3 lignes dans `PLAN-DESIGN-2026-12-01.md`
   (revert du lot, ou `git reset --hard pre-doctrine-2026-12-01` + redeploy).

### Étape D — Rapport final
Un seul message structuré pour Sam : ce qui a été mesuré, ce qui a été changé,
captures avant/après, état du build, ce qui reste, et le chemin de rollback exact.
Pas de « veux-tu que je continue ? ».

## 5. Interdits
- Ne pas toucher au proxy `coming-soon` ni au bypass `taka-preview`.
- Ne pas modifier la CSP, les headers de sécurité, ni la config Stripe/Fedapay.
- Ne pas installer de nouvelle bibliothèque UI : le projet est déjà en Tailwind 4 ;
  si un composant manque, écris-le, ne l'achète pas.
- Ne pas changer la charte (noir/crème/jaune) : la resserrer, pas la remplacer.

## 6. Preuves déjà collectées
- `/root/taka-home-full.png` — accueil pleine page, 1272×3994.
- `/root/taka-projects.png` — section « Projets en vedette » plein format.
- `/root/taka-home-mobile.png` — accueil 390×844.
