# PLAN-DESIGN-2026-12-01 — Plan d'attaque refonte design Taka Inside

Date : 2026-12-01
Branche : `design/doctrine-pass`
Tag de rollback : `pre-doctrine-2026-12-01` (commit `8f416ac`)

---

## Signature retenue

**La rasta-line comme marqueur de section.**
- Liseré 4 px en haut de chaque section avec une couleur fonctionnelle :
  - Jaune `#E5B800` : sections conversion / actions.
  - Vert `#1B8A3A` : sections vie/communauté.
  - Rouge `#C41E3A` : sections culture/musique.
  - Noir `#0A0A0A` : sections information.
- Titres de section numérotés `01`, `02`, `03`… en 14 px / 600, alignés à gauche au-dessus du h2.
- Le jaune devient **uniquement** la couleur de CTA primaire.
- Le vert devient **uniquement** la couleur de succès/validation.
- Le rouge devient **uniquement** la couleur d'alerte/urgence.
- Le noir devient la couleur de CTA secondaire sur fond crème.

---

## Lots (1 lot = 1 commit atomique)

### Lot 1 — Système de base : typographie, rayons, reduced-motion
**Impact** : Haut (touche toutes les pages)
**Effort** : Faible
**Risque** : Faible (CSS/variables uniquement)
**Rollback** : `git revert <sha-lot1>`

Actions :
1. Déclarer une échelle typographique explicite dans `globals.css` :
   - Display XL : 72 px / 700 / line-height 1.05 (hero home/label)
   - Display L : 48 px / 700 / line-height 1.1 (page headers)
   - H2 : 30 px / 700 / line-height 1.2
   - H3 : 20 px / 600 / line-height 1.3
   - Body : 16 px / 400 / line-height 1.6
   - Small : 14 px / 500 / line-height 1.5
2. Standardiser les rayons :
   - `8px` : boutons, badges, inputs, cartes.
   - `12px` : modales, drawers, grandes sections.
   - Supprimer `rounded-full` du système (remplacer par `8px` ou pictogramme carré).
3. Wrapper toutes les animations dans `@media (prefers-reduced-motion: reduce)`.
4. S'assurer que `font-display` (Space Grotesk) est appliqué sur tous les h1-h4 et CTA.

### Lot 2 — Hiérarchie des actions et couleurs
**Impact** : Très haut
**Effort** : Moyen
**Risque** : Moyen (changements visuels sur la home)
**Rollback** : `git revert <sha-lot2>`

Actions :
1. Créer trois classes de boutons : `.btn-primary` (jaune/noir), `.btn-secondary` (noir/blanc), `.btn-ghost` (transparent/noir + underline).
2. Remplacer tous les CTA existants par ces trois classes.
3. Sur la home : 1 action primaire par section (généralement jaune), 1 action secondaire max (ghost ou noir).
4. Sur `/projets` : unifier les cartes avec un seul CTA primaire (`Voir le projet`) et un lien secondaire ghost.
5. Supprimer le vert comme CTA principal ; réserver aux états de succès (formulaires, badges).
6. Supprimer le rouge comme CTA secondaire ; réserver aux statuts urgents.

### Lot 3 — Suppression des emojis et remplacement par icônes
**Impact** : Très haut
**Effort** : Faible
**Risque** : Faible
**Rollback** : `git revert <sha-lot3>`

Actions :
1. Identifier tous les emojis dans le DOM (`Soutenir 💛`, `Bénévolat 🌱`, etc.).
2. Les remplacer par du texte propre ou des icônes inline SVG (Lucide si disponible, sinon SVG inline).
3. Interdire l'usage d'emoji comme icône d'interface dans la documentation.

### Lot 4 — Cartes projet et métadonnées
**Impact** : Moyen
**Effort** : Moyen
**Risque** : Moyen (structure de carte)
**Rollback** : `git revert <sha-lot4>`

Actions :
1. Fixer un ratio d'image commun sur les cartes projet (aspect-video ou 16/10).
2. Regrouper métadonnées : statut en pastille + date, tags sur ligne séparée, description en `line-clamp-3`.
3. Hauteur fixe du corps de carte pour éviter la troncature au milieu des mots.
4. Un seul CTA par carte.

### Lot 5 — Signature rasta-line + numérotation des sections
**Impact** : Haut
**Effort** : Moyen
**Risque** : Moyen (changements structurels)
**Rollback** : `git revert <sha-lot5>`

Actions :
1. Créer un composant `SectionHeader` acceptant `number`, `title`, `color`.
2. Créer un composant `SectionRoot` avec `topBorder` coloré.
3. Appliquer sur la home, label, association, projets.
4. Supprimer le pattern "titre à gauche + bouton jaune plein à droite" répété 4 fois.

### Lot 6 — Correction des pages de conversion (don, bénévole, paiement)
**Impact** : Haut
**Effort** : Faible
**Risque** : Faible
**Rollback** : `git revert <sha-lot6>`

Actions :
1. Forcer `font-display` sur les h1 de `/faire-un-don` et `/devenir-benevole`.
2. Corriger le titre de page `/paiement` (`Paiement` avec majuscule).
3. Corriger les titres dupliqués (`Projet | Taka Inside | Taka Inside`, etc.).
4. Simplifier la navigation sur `/faire-un-don` (optionnel, à discuter avec Sam — pas bloquant).

### Lot 7 — Cibles tactiles et accessibilité micro
**Impact** : Moyen
**Effort** : Faible
**Risque** : Faible
**Rollback** : `git revert <sha-lot7>`

Actions :
1. S'assurer que tous les liens/boutons ont une zone cliquable ≥ 44×44 px (padding si nécessaire).
2. Vérifier les contrastes après les changements de couleur.

---

## Procédure de rollback

**Option A — Revert d'un lot précis :**
```bash
git revert --no-edit <sha-du-lot>
```

**Option B — Retour complet à l'état initial :**
```bash
git checkout master
git reset --hard pre-doctrine-2026-12-01
git push --force-with-lease origin master
# Vercel auto-deploy relancera le déploiement du commit 8f416ac
```

**Vérification post-rollback :**
- `npm run build` = 0
- healthcheck `https://takainside.org/?preview=taka2026` = 200
- comparer captures avant/après.

---

## Critères d'acceptation

- [ ] Build Next.js = 0 erreur, 0 warning bloquant.
- [ ] `tsc` = 0.
- [ ] Aucun emoji comme icône d'interface sur les pages auditées.
- [ ] Couleurs de CTA : jaune=primaire, noir=secondaire, vert=succès, rouge=alerte.
- [ ] `prefers-reduced-motion` respecté.
- [ ] Échelle typo cohérente sur 11 pages auditées.
- [ ] Captures avant/après pour chaque page touchée.
- [ ] Pas de merge sur `master` sans go de Sam.
