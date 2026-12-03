# CHANTIER DESIGN — état vivant (à lire avant toute action design)

Dernière mise à jour : 2026-12-02 (lots 9 et 10)
Propriétaire : agent `taka-inside`
Repo : `/root/taka-inside` · Front : `frontend/` (Next 16 / React 19 / Tailwind 4)

## Où on en est

| Élément | Valeur |
|---|---|
| Branche de travail | `design/doctrine-pass-lot5` (PR #1) |
| Branche de prod | `master` (intacte, `8f416ac`) |
| Tag de rollback | `pre-doctrine-2026-12-01` → `8f416ac` (poussé) |
| Build | `npm run build` = 0 erreur |
| `tsc --noEmit` | 3 erreurs **préexistantes** dans `e2e/checkout-payment-methods.spec.ts` (fichier jamais touché par le chantier) |
| Merge prod | **interdit sans go explicite de Sam** (le merge déclenche l'auto-deploy Vercel) |

## Lots

| Lot | Sujet | SHA | État |
|---|---|---|---|
| 1 | Échelle typo, rayons, `prefers-reduced-motion`, `SectionHeader` | `cbcce54` | fait |
| 2 | `btn-primary/secondary/ghost`, un CTA primaire par section, vert=succès, rouge=urgence | `543482a` | fait |
| 3 | Émojis-icônes → SVG inline | `b75f80e` | fait |
| 4 | Cartes projet : ratio 16/10, `line-clamp-3`, métadonnées rangées, un CTA | `19ec868` | fait |
| 5 | `SectionRoot` / `SectionHeader` / `RastaLine` + tokens typo et rayons, accueil refactoré | `0b79e99` | fait |
| 6 | Palette sémantique `--color-*` + migration des classes hardcodées + contrastes AA | `b4288c6` | fait |
| 6bis | Mode sombre retiré de la PR (appliqué à moitié) → `CHANTIER-DARK-MODE.md` | `e963028` | reporté |
| 7 | `focus-visible`, `prefers-reduced-motion`, `AnimatedButton` | `e17b38a` | fait |
| 8 | SEO/head : titres dupliqués `X \| Taka Inside \| Taka Inside`, `/boutique` et `/paiement` sans titre, h1 absent au SSR de la confirmation | `6534bde` | fait |
| 9 | Pages intérieures : heros migrés sur `SectionRoot`/`SectionHeader` (`as`, `rule`, eyebrow red/green) — boutique, association, label, 3 pages légales, page de don statique | `3efdee6` | fait |
| 10 | Cibles tactiles ≥ 44×44 px : `.tap-link`, header, footer, contact, puces bénévole, cartes projet — audit 390 px = 0 cible < 44 px sur 10 pages | `3c3a06a` | fait |
| 13 | SEO : sitemap dynamique (projets, produits, artistes, pages CMS), canonique `.org`, `robots.txt` durci, `/radio` redirigé | `a2f6b21` | fait |
| 12 | Routage : slugs inconnus → vrai 404 (fin du placeholder admin indexable), `/panier` → `/boutique` (308), 404 aux couleurs de la doctrine | `0264ff7` | fait |
| 11 | Cohérence des CTA : un seul bouton plein par groupe, secondaire en bouton contour (`.btn-secondary`/`.btn-ghost`), primaire noir sur fond jaune, icônes CTA typées | `a8febc7` | fait |

Docs de référence : `AUDIT-DESIGN-2026-12-01.md`, `PLAN-DESIGN-2026-12-01.md`, `RAPPORT-LOTS-2-4.md`.

## Preuve visuelle (faite)

Captures desktop 1440 et mobile 390 des 6 pages dans `design-captures/` (baseline, lots 5/6/7, après retrait du dark mode) + captures de la preview Vercel dans `design-captures/preview-final/`.

## Procédure de capture

1. `npm run dev` sur le port habituel, ou build + `npm start`.
2. Auditer **toujours** via `?preview=taka2026` (sinon écran « Site en construction », c'est le proxy `src/proxy.ts`, pas un bug).
3. Captures desktop 1440 et mobile 390 pour : `/`, `/projets`, `/boutique`, `/label-musical`, `/faire-un-don`, `/devenir-benevole`.
4. Recalculer les contrastes réels dans le DOM, pas à l'œil.

## Règles dures

- Un lot = un commit atomique = un `git revert <sha>`.
- `npm run build` doit passer avant chaque commit.
- Ne pas toucher : proxy `coming-soon`, bypass `taka-preview`, CSP, Stripe/Fedapay, contenu Strapi (sauf mention écrite).
- Aucune nouvelle dépendance UI : tout est en Tailwind 4, on écrit les composants manquants.
- Palette conservée : `#0A0A0A` / `#F5F3EF` / `#E5B800`, vert `#147A32` (AA sur crème) = succès, rouge `#C41E3A` = urgence. Cible tactile : 44×44 px (WCAG 2.5.5). Le jaune ne sert plus qu'au CTA primaire.

## Rollback

```bash
# annuler un lot
git revert --no-edit <sha>
# retour complet à l'état d'avant le chantier
git checkout master && git reset --hard pre-doctrine-2026-12-01
git push --force-with-lease origin master   # redéploie 8f416ac via Vercel
```
