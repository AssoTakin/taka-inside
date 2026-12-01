# Rapport — Lots 2, 3, 4 / design doctrine Taka Inside

**Branche** : `design/doctrine-pass`  
**Base** : `cbcce54` (lot 1, build OK)  
**Date** : 2026-12-01

---

## Résumé

Les trois lots demandés ont été exécutés, chacun validé par `npm run build` (0 erreur, TypeScript inclus) et commité de façon atomique. Aucune modification n'a touché le proxy coming-soon, la CSP ni Stripe.

| Lot | Thème | SHA | Build |
|-----|-------|-----|-------|
| 2 | Hiérarchie actions et couleurs | `543482a` | OK |
| 3 | Remplacement des émojis-icônes par SVG inline | `b75f80e` | OK |
| 4 | Cartes projet uniformisées | `19ec868` | OK |

---

## Fichiers touchés (depuis `cbcce54`)

- `frontend/src/app/(pages)/[slug]/page.tsx`
- `frontend/src/app/association/page.tsx`
- `frontend/src/app/boutique/[slug]/AddToCartButton.tsx`
- `frontend/src/app/boutique/[slug]/SupportButton.tsx`
- `frontend/src/app/boutique/[slug]/page.tsx`
- `frontend/src/app/boutique/page.tsx`
- `frontend/src/app/commande/[commandeId]/page.tsx`
- `frontend/src/app/contact/page.tsx`
- `frontend/src/app/devenir-benevole/BenevolePageClient.tsx`
- `frontend/src/app/label-musical/[slug]/page.tsx`
- `frontend/src/app/label-musical/page.tsx`
- `frontend/src/app/page.tsx`
- `frontend/src/app/paiement/confirmation/page.tsx`
- `frontend/src/app/projets/ProjectGrid.tsx`
- `frontend/src/app/projets/[slug]/page.tsx`
- `frontend/src/app/telecharger/[token]/page.tsx`
- `frontend/src/components/ContactForm.tsx`
- `frontend/src/components/artistes/AudioPreviewPlayer.tsx`
- `frontend/src/components/layout/Footer.tsx`
- `frontend/src/components/layout/Header.tsx`
- `frontend/src/components/layout/HeaderClient.tsx`
- `frontend/src/components/layout/WhatsAppButton.tsx`
- `frontend/src/components/payments/DonStripeForm.tsx`
- `frontend/src/components/payments/FedaPayDonButton.tsx`
- `frontend/src/components/ui/CartDrawer.tsx`
- `frontend/src/contexts/CartContext.tsx`

---

## Détails par lot

### Lot 2 — Hiérarchie actions et couleurs (`543482a`)

- Mapping des CTAs dynamiques et statiques sur les classes système : `.btn-primary` (jaune, action principale), `.btn-secondary` (noir/blanc), `.btn-ghost` / `.btn-ghost-on-dark`.
- Un seul CTA primaire par section ; les actions annexes (soutenir, bénévolat, écouter, télécharger) passent en secondaire/ghost.
- Tous les badges passent de `rounded-full` à `rounded-lg` (doctrine 8 px), sauf les points d'animation "EN DIRECT".
- Avatars/fallbacks passent à `rounded-xl` ; formes décoratives rouges à `rounded-2xl`.
- Boutons de paiement standardisés visuellement (pas de changement fonctionnel Stripe/FedaPay).

### Lot 3 — Remplacement des émojis par SVG inline (`b75f80e`)

- Notes de musique flottantes de l'héro remplacées par des SVG inline.
- Icônes de panier, alertes contact, étapes de commande, téléchargement, confirmation de paiement : émojis remplacés par des SVG sémantiques (`check`, `exclamation`, `truck`, `package`, `inbox`, `download`, etc.).
- Titre "📱 Réseaux sociaux" nettoyé.
- Le fichier `coming-soon/ComingSoonClient.tsx` n'a pas été modifié (hors périmètre).

### Lot 4 — Cartes projet (`19ec868`)

- `ProjectGrid.tsx` et `FeaturedProjectsSection` dans `page.tsx` alignés :
  - ratio d'image constant `aspect-[16/10]` ;
  - description avec `line-clamp-3` au lieu de `substring` manuel ;
  - métadonnées (statut + catégorie/tag) rangées sur une ligne, la catégorie tronquée à droite ;
  - une seule action primaire "Voir le projet", "Soutenir" et "Bénévolat" en ghost ;
  - image entièrement cliquable vers la page projet ;
  - espacement boutons poussé en bas avec `mt-auto`.

---

## Résultat du build final

```
npm run build
▲ Next.js 16.2.6 (Turbopack)
✓ Compiled successfully in 5.9s
  Running TypeScript ...
  Finished TypeScript in 8.1s
✓ Generating static pages using 3 workers (37/37)
  Finalizing page optimization ...
```

Aucune erreur. Toutes les routes statiques et dynamiques sont générées.

---

## Ce qui reste à vérifier visuellement

- [ ] Rendu des cartes projet sur mobile : le ratio 16/10 et le line-clamp-3 doivent rester cohérents.
- [ ] Contraste du badge "À venir" (`bg-taka-yellow text-taka-black`) et du badge "Terminé" (`bg-taka-gray text-white`) sur fond blanc.
- [ ] Alignement vertical des cartes `ProjectGrid` quand les titres/description ont des longueurs très différentes (test avec données réelles).
- [ ] Bouton "Télécharger l'album" et lien de téléchargement dans la page de confirmation : vérifier le clic.
- [ ] Drawer panier : icône de fermeture SVG et les deux boutons `.btn-*`.
- [ ] Pas de régression sur les pages de don / checkout / Stripe (interdit de modifier, mais à vérifier après déploiement).
- [ ] Page `label-musical/[slug]` : les liens streaming/shop arrondis et les boutons single doivent rester utilisables.

---

## Non réalisé / non concerné

- **Merge sur master** : non effectué (conformément à la consigne).
- **Proxy coming-soon / CSP / Stripe** : non modifiés.
- Les émojis restants dans `frontend/src/app/coming-soon/ComingSoonClient.tsx` n'ont pas été touchés.
