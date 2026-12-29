# CHANGELOG

Toutes les modifications notables du projet Taka Inside sont documentées ici.

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
versions selon [Semantic Versioning](https://semver.org/lang/fr/).

## [Unreleased]

### Ajouté
- **Le reçu fiscal porte les mentions manquantes du Cerfa 11580\*05.** Trois d'entre
  elles n'étaient pas imprimées : l'**objet de l'organisme**, la **date de délivrance**
  du reçu (distincte de la date du versement) et l'**adresse postale du donateur**.
  Le formulaire de don recueille désormais adresse, code postal et ville — facultatifs
  mais recommandés — transmis aux deux prestataires (Stripe et FedaPay) et repris sur
  le PDF. Sans adresse, le bloc DONATEUR reste compact : la mention apparaît dès que
  l'information existe, jamais vide.
- **Un reçu de don est maintenant vérifiable.** Le PDF porte un code de contrôle
  `HMAC-SHA256(numéro de reçu, montant)` calculé avec `RECEIPT_VERIFY_SECRET` (secret
  serveur), affiché sur la ligne « Contrôle d'authenticité ». La page publique
  `/verifier-recu` saisit numéro + code, retrouve la fiche `dons` dans Strapi, recalcule
  le code et répond : montant, date, donateur abrégé. Un faux reçu — y compris avec un
  numéro recopié d'un reçu réel — est rejeté. La route ne renvoie jamais l'e-mail ni
  l'adresse postale, et se limite à 12 vérifications par minute et par IP. Ce n'est pas
  une signature eIDAS (pas de certificat) : c'est une preuve d'émission contrôlable.

### Modifié
- **Les chiffres de l'accueil sont reliés à la base, métrique par métrique.** Chaque
  bloc `homepage.stat-item` de Strapi porte un champ `source` : `auto` (valeur calculée
  depuis la base — projets, artistes, années d'existence, bénévoles) ou `manuel` (valeur
  saisie, affichée telle quelle). Fin de l'écrasement global où la section CMS imposait
  ses quatre chiffres : un bloc peut suivre la réalité pendant qu'un autre conserve une
  valeur éditoriale, et l'arbitrage se fait dans l'admin sans redéploiement. En mode
  `auto`, un compteur sans donnée (bénévoles à 0) masque son bloc au lieu d'afficher un
  zéro, et un `suffixe` optionnel (ex. `+`) s'ajoute au chiffre calculé. Un bloc sans
  `source` reste traité comme `manuel` : les données existantes ne cassent pas.
  Résolution dans `resolveHomeStats()` (`src/lib/site-stats.ts`), couverte par 7 tests.
  La grille du bloc s'adapte au nombre de chiffres affichés (3 → 3 colonnes).
- **Chiffres de l'accueil passés en mode `auto` en production** (PUT `homepage`) : projets,
  artistes, années et bénévoles suivent désormais la base — l'accueil affiche 4 / 2 / 5 et le
  bloc bénévoles disparaît tant que `benevoles` est vide. Idem sur `/association`, dont les
  chiffres (`page-content[association].formConfig.stats`) ont été vidés pour retomber sur les
  compteurs réels.

### Supprimé
- **Données de test retirées de la production.** Les collections `commandes`,
  `benevoles` et `message-contacts` ne contenaient que des traces de recette : la
  commande de test à 1 € (statut `rembourse`, jeton de téléchargement expiré depuis le
  2026-12-29, produit de test déjà supprimé), deux fiches bénévoles en `@yopmail.com`,
  un message de contact « dsds ». Impact vérifié avant suppression : aucun — le jeton
  était mort, aucune relation ne pointait vers ces fiches. Une copie JSON des
  enregistrements est archivée hors dépôt. Effet de bord assumé : `getSiteStats()`
  compte désormais **0 bénévole** ; les chiffres affichés sur l'accueil restent ceux
  saisis à la main dans le bloc `stats-section`.

### Corrigé
- **Les liens de téléchargement personnels sont désormais `noindex`.** `/telecharger/<token>`
  n'exportait aucune métadonnée : la page héritait de l'indexation par défaut, y compris
  quand le jeton est invalide (page « soft 404 » indexable, repérée par la sonde de
  lancement). Un lien d'acheteur ne doit jamais finir dans un moteur de recherche :
  `robots: noindex, nofollow, nocache` couvre les deux cas.
- **La CGV promettait encore « trois téléchargements ».** Le texte publié dans Strapi
  (`conditions-generales-vente`, § 6) datait du modèle plafonné, abandonné depuis : le
  lien personnel reste actif 7 jours **sans plafond**, se reprend après une coupure et se
  désactive une fois le fichier entièrement récupéré. La clause décrit désormais le
  service réellement rendu — un client qui relisait la CGV pouvait croire son lien mort
  après trois essais. Corrigé côté CMS (aucun déploiement nécessaire, ISR 30 s).
- **Le test `digital policy` ne compilait plus.** Il importait `MAX_DOWNLOADS`, supprimé
  de `src/lib/digital-policy.ts` lors de l'abandon du plafond : la suite jest était rouge
  sur `master` (46/47) sans que la CI le voie — `.github/workflows/frontend.yml` ne lance
  que `lint`, `build` et Playwright. Le test vérifie maintenant la politique effective
  (TTL de 7 jours, reprise, désactivation après récupération complète). Suite **47/47**.
- **`STATUS.md` n'avait aucun état courant.** Les tableaux datés décrivaient encore
  « token + 3 téléchargements » et « site gated » (vrai au 2026-12-13, faux depuis) : un
  bandeau daté résume désormais l'état vérifié en production — site public, KIKOKO 4 €
  seul produit en vente, lien 7 jours sans plafond, suite 47/47.
- **Le reçu fiscal est désormais un vrai PDF joint au mail de remerciement.** Jusqu'ici le mail ne portait qu'une référence (`TI-2026-00001`) : un donateur ne peut pas justifier sa réduction d'impôt avec un numéro dans un e-mail. `don-receipt.ts` génère une page A4 sans dépendance avec les mentions du Cerfa 11580*05 (organisme, SIRET, RNA, qualité d'intérêt général, montant en chiffres et en toutes lettres, taux de 66 %, signature), expédiée en pièce jointe via `/api/email/send`. Le document est à l'en-tête du logo de l'association (JPEG embarqué dans `taka-logo.ts`) ; la contre-valeur FCFA n'apparaît que pour un règlement Mobile Money. La mention « signé
  électroniquement » a été retirée : elle n'était pas vérifiable (aucune signature
  cryptographique). Le reçu porte désormais « établi par voie électronique par
  l'organisme ». Pied de page réduit à une ligne (association, siège, SIRET) au lieu
  de répéter le bloc de signature.
- **Un seul enregistrement par paiement.** `checkout.session.completed` et `payment_intent.succeeded` arrivent dans la même seconde : deux fiches `dons` et deux numéros de reçu étaient créés pour un seul paiement. Le handler `payment_intent.succeeded` s'efface quand le PaymentIntent vient d'une session Checkout, et `createDonation` refait un contrôle après 600 ms.
- **Un don n'ouvre plus deux fiches et deux numéros de reçu.** Un paiement par carte déclenche `checkout.session.completed` **et** `payment_intent.succeeded` à la même seconde : les deux handlers écrivaient avant que la recherche d'idempotence ne voie la première fiche. Désormais l'événement `payment_intent.succeeded` s'efface quand le PaymentIntent provient d'une session Checkout, et `createDonation` refait un contrôle après 600 ms. Constaté sur un vrai don de 1 € : deux fiches `TI-2026-00001` et `TI-2026-00002` pour un seul paiement (don de test remboursé, fiches supprimées).
- **Une échéance de don mensuel reste reconnue même sans métadonnées recopiées.** Le webhook ne lisait que `subscription.metadata` ; il lit maintenant aussi `subscription_details.metadata` (recopié par Stripe sur la facture). Sans ce repli, un abonnement sans métadonnées aurait ses renouvellements comptés « hors don » et perdus.
- **La description SEO de la boutique** parle d'albums numériques, comme le bandeau, et plus de vinyles.
- **Les dons mensuels sont enfin enregistrés à chaque échéance.** Le code traitait `invoice.paid`, mais l'endpoint Stripe de production n'abonne que `checkout.session.completed`, `payment_intent.succeeded` et `invoice.payment_succeeded` : les renouvellements tombaient dans `default` et n'étaient jamais inscrits dans `dons`. Le `case` couvre désormais les deux noms d'événement (`invoice.paid` + `invoice.payment_succeeded`), l'idempotence par `stripe_inv_<id>` empêchant tout doublon si Stripe envoie les deux.
- **Le sous-titre de la boutique annonçait encore BeniExpress.** La mention avait été retirée du code (`page.tsx`), mais la fiche `page-contents` de slug `boutique` dans Strapi porte son propre `subtitle`, qui écrase la valeur de repli : c'était donc le CMS qui s'affichait. Le texte de Strapi est corrigé — la boutique parle d'albums numériques en téléchargement immédiat, sans promesse de transporteur ni de livraison physique.
- **La médiathèque Strapi commande à nouveau les visuels de la boutique.** `resolveProductImage` et `GET /api/produits` convertissent désormais les URLs R2 via `toPublicMediaUrl` (proxy `/api/media/<clé>`) au lieu de les écarter : la pochette KIKOKO vient du CMS et non plus de trois copies locales divergentes (`public/images/kikoko-cover.jpg`, `public/images/produits/kikoko.jpg`, override codé en dur dans la route API). Les fichiers du dépôt ne servent plus que de repli. Conséquence : changer un visuel dans Strapi suffit, sans redéploiement.
- **Une seule adresse de contact public.** Les pages de téléchargement et le reçu PDF renvoyaient vers `contact@takainside.org` alors que le pied de page, les mentions légales et le formulaire de contact utilisent `kwabo@takainside.org` (adresse réellement relevée). Tout pointe désormais vers la même boîte.

## [0.11.0] - 2026-12-28

### Ajouté
- **Encaissement mobile money opérationnel (FedaPay).** Le formulaire `/faire-un-don` et le passage en caisse boutique envoient désormais leur contexte complet à `/api/fedapay/create-transaction` (`custom_metadata` : type, e-mail, prénom, nom, téléphone, fréquence, message, produits, livraison). Tout ce qui permet de livrer après paiement voyage avec la transaction : l'URL de retour n'est qu'un confort d'affichage, jamais une preuve.
- **Point de règlement unique.** `frontend/src/lib/fedapay-settlement.ts` (`settleFedapayTransaction`) est appelé par la page de retour (`GET /api/fedapay/verify?tx=`), le webhook (`POST /api/webhooks/fedapay`, signature `X-FEDAPAY-SIGNATURE` + HMAC du corps brut) et le cron de réconciliation (`GET /api/cron/reconcile-fedapay`, protégé par `CRON_SECRET`, planifié une fois par jour dans `vercel.json`). L'état est **toujours relu** via `GET /v1/transactions/:id`, jamais déduit du paramètre d'URL.
- **Les dons sont enfin enregistrés.** `frontend/src/lib/donations.ts` crée une fiche `dons` (idempotente sur `transaction_id`), attribue un numéro de reçu `TI-<année>-<n°>`, l'enregistre (`numero_recu`, `recu_envoye`) et envoie le remerciement. Avant, un don payé ne produisait rien (FedaPay) ou une commande fantôme (Stripe).
- **Dons mensuels Stripe suivis** : `invoice.paid` crée une fiche par échéance, `invoice.payment_failed` et `customer.subscription.deleted` sont journalisés ; `subscription_data.metadata` porte le contexte du don.
- **Délivrabilité des e-mails transactionnels.** `frontend/src/lib/mailer.ts` (`sendTransactionalEmail`) passe par `/api/email/send` avec `INTERNAL_EMAIL_SECRET`, valide le destinataire et **échoue explicitement** (booléen + log) au lieu d'avaler une erreur Resend.
- **Mail de remerciement éditable sans redéploiement.** Nouveau content-type Strapi **`email-template`** (`cle` unique, `objet`, `preheader`, `titre`, `corps` en **blocs riches**, `boutonTexte`/`boutonUrl`, `signature`, `actif`). `frontend/src/lib/cms-email-template.ts` le lit avec un cache de 60 s, `frontend/src/lib/rich-blocks.ts` convertit les blocs en HTML e-mail (styles en ligne, aucun flexbox) et en texte brut, `frontend/src/lib/donation-email.ts` substitue les variables `{{prenom}}`, `{{montant}}`, `{{montant_xof}}`, `{{date}}`, `{{methode}}`, `{{numero_recu}}`, `{{lien_site}}`, `{{lien_projets}}`. Repli codé en dur si le CMS est indisponible : un CMS en panne ne bloque jamais un e-mail. Le modèle `don-merci` est créé automatiquement au démarrage du backend (`bootstrap`).
- **`GET /api/fedapay/verify`** : retour de paiement mobile money, réponse `{state, kind, orderId, donId, email}` en `no-store`, `400` si `tx` n'est pas numérique.

### Modifié
- **La page de confirmation refuse d'afficher un faux succès.** `ConfirmationClient.tsx` ne dit « Paiement confirmé » que si Stripe (`verify-checkout-session`) ou FedaPay (`fedapay/verify`) confirme l'encaissement ; `?status=success` sans référence de transaction affiche « Aucun paiement à confirmer ». Les dons ont leur propre écran (montant, référence, remerciement) au lieu d'un renvoi vers la boutique.
- **`success_url` Stripe transporte `session_id={CHECKOUT_SESSION_ID}`** (il ne le faisait pas : d'où le succès sans commande). E-mail et nom du donateur deviennent **obligatoires** côté API (`400` sinon), sans quoi aucun reçu n'est envoyable.
- **Chiffres du site calculés, plus inventés.** `frontend/src/lib/site-stats.ts` compte projets, artistes et bénévoles dans le CMS et calcule les années depuis 2021 : les « 10+ / 5+ / 50+ » codés en dur sur l'accueil et `/association` disparaissent (réel : 4 projets, 2 artistes). Un compteur à 0 est préférable à un chiffre décoratif.
- **Sous-titre de la boutique** : plus de mention de BeniExpress (transporteur non contractualisé) ni de promesse de livraison non tenue.
- **`/faire-un-don`** : le texte ne promet plus un « reçu fiscal » abstrait mais décrit le justificatif numéroté réellement envoyé par e-mail après paiement.
- **Étiquettes de projets** : l'accueil n'affiche plus la liste brute des tags CMS (« musique, reprises, tubes, bénin »), mais le premier tag.

### Corrigé
- **Mobile Money réellement fonctionnel (trois défauts de l'intégration FedaPay)** : le corps de création était envoyé sous `{transaction:{…}}` alors que l'API attend les champs **à la racine** (réponse `400 — Paramètre manquant currency`, aucun don ne pouvait aboutir) ; `/transactions/:id/token` renvoie `{token,url}` et c'est le **jeton** qui était utilisé comme adresse de paiement (on navigue maintenant vers `https://process.fedapay.com/<token>`) ; un `502` transitoire de Cloudflare affichait un échec définitif (deux reprises avec back-off, User-Agent explicite, message dédié `503`). Le don mensuel par Mobile Money est refusé (`400`) et le sélecteur masqué : FedaPay n'encaisse que l'unitaire.
- **Le formulaire de don collecte l'identité nécessaire au reçu** (nom\*, e-mail\*, prénom, téléphone, pays, message, consentement newsletter) et bloque l'envoi tant que nom et e-mail valides manquent.
- **Le webhook Stripe ne traite plus un don comme une commande** ; la création de commande est factorisée dans `frontend/src/lib/order-fulfillment.ts` (partagée avec FedaPay).
- **Webhook FedaPay : clé secrète câblée.** `FEDAPAY_WEBHOOK_SECRET` est renseigné en production sur Vercel : un appel non signé reçoit désormais `401 — Signature invalide`, vérifié en direct, et les événements émis par FedaPay restent traités (`transaction.created` → `200`).
- **Réconciliation FedaPay réparée.** Le cron `0 6 * * *` interrogeait `GET /v1/transactions?per_page=…`, que FedaPay refuse désormais (`400 — Invoquer /v1/transactions est obsolète`) : le filet de sécurité répondait `500` à chaque passage, donc n'a jamais rien réconcilié. Il utilise maintenant `GET /v1/transactions/search?per_page=…` (le filtre `status` y étant ignoré, le tri reste fait côté code).
- **Dépendance morte retirée du frontend.** `@aws-sdk/s3-request-presigner` (et ses 20 paquets transitifs) n'était importé nulle part : les médias passent par le proxy Strapi `/api/media/<clé>`, jamais par une URL R2 signée côté navigateur. `npm uninstall` → 135 lignes de `package-lock.json` en moins, build vérifié.
- **Variables Vercel mortes supprimées.** `R2_ENDPOINT`, `R2_ACCESS_KEY_ID` et `R2_SECRET_ACCESS_KEY` étaient déclarés dans le projet frontend alors qu'aucun fichier de `frontend/src` ne les lit (seul Strapi, sur Railway, utilise les identifiants du bucket). Supprimés, redéploiement, parcours revérifié : pages, médias via le proxy `/api/media`, revalidation, cron, webhook.
- **Variables Vercel : plus aucun secret « lisible ».** Les 11 variables signalées « Needs Attention » (`securityIssues: readable-secret`) sont passées en type **Sensitive** : `CRON_SECRET` ×3, `REVALIDATE_SECRET`, `RESEND_API_KEY`, `FEDAPAY_SECRET_KEY`, `STRAPI_API_TOKEN` ×2, `STRIPE_SECRET_KEY`, `INTERNAL_EMAIL_SECRET`, `MEDIA_INTERNAL_SECRET`, `PREVIEW_SECRET`. Vérifié après redéploiement : revalidation `200`, cron authentifié, `email/send` `401` sans secret et `400` avec, Stripe et Resend valides.
- **Création FedaPay rejouée : la transaction existante est réutilisée.** `merchant_reference` est unique ; si la réponse d'une création réussie se perd (`502` Cloudflare), la reprise renvoyait `400 — merchant_reference n'est pas disponible` et le client voyait un échec. Le client cherche maintenant la transaction par référence (`GET /v1/transactions/search?merchant_reference=…`) et réutilise celle qui attend.
- **Webhook FedaPay déclaré** dans le tableau de bord (`#12912`, « Tous les événements », actif depuis le 2026-12-28) ; réception confirmée dans les logs d'exécution Vercel (`transaction.created` → `200`).
- **Webhook FedaPay : seule la famille `transaction.*` est traitée.** Le point de terminaison peut être déclaré sur « tous les événements » sans risque : les événements `payout.*`, `customer.*` ou `payment_request.*` portent un `entity.id` qui n'est pas une transaction et auraient pu réconcilier une transaction homonyme. Ils sont désormais acquittés (`200`) et ignorés.

## [0.10.0] - 2026-12-26

### Ajouté
- **Textes de section éditables dans Strapi.** Les messages affichés par défaut (« Aucune actualité pour le moment. Revenez bientôt ! », « Aucun artiste pour le moment… », « Aucun produit disponible… ») et les surtitres de section (« Artistes du label », « Actualités du label ») étaient **codés en dur** dans les composants : impossible de les modifier sans déploiement. Ils sont désormais des champs du CMS, avec repli sur le texte actuel tant qu'ils sont vides :
  - single type **Page Label Musical** → `artistsSectionEyebrow`, `actualitesSectionEyebrow`, `artistsEmptyText`, `actualitesEmptyText` ;
  - collection **Page Content** → `emptyText` (message d'une liste vide, utilisé par la boutique).
  Modifier le texte dans Strapi suffit ; le site suit en ≤ 10 s (aucun code à toucher, aucun redéploiement).

### Modifié
- **`/label-musical` et `/boutique` lisent ces champs** avec repli sur les valeurs historiques : aucune page ne change d'apparence tant que les champs restent vides.

## [Unreleased]

### Ajouté
- **Garde-fou automatique de réconciliation CMS ↔ site.** `frontend/scripts/cms-reconciliation.mjs` (`npm run check:cms`) parcourt tous les contenus publiés (`artistes`, `produits`, `projets`, `page-contents`) et vérifie pour chacun que la page répond `200`, que le texte du contenu figure dans le HTML servi, que la variante **MAJUSCULES** du slug répond aussi `200`, que le brouillon n'est pas plus récent que la publication (« Publish » oublié), et que `/api/revalidate` sans secret renvoie `401`. Code de sortie `1` au premier écart. Lancé toutes les 3 h par `.github/workflows/cms-reconciliation.yml` (secret de dépôt `STRAPI_API_TOKEN`) : une régression de la chaîne Strapi → site casse le workflow avec une trace datée, au lieu d'être découverte par un visiteur. Premier passage en production : 12 vérifications, 0 écart après correctifs.
- **Reçu PDF dans l'archive livrée.** Chaque téléchargement sert désormais un ZIP contenant le fichier acheté **et** `RECU-COMMANDE-<n>.pdf` (numéro, date, client, lignes, total, devise, moyen de paiement, référence de transaction). Le PDF est généré à la volée sans dépendance (`frontend/src/lib/receipt.ts`, A4, Helvetica/WinAnsi, table dédiée pour `€`, tirets et apostrophes typographiques) et reste **déterministe** : même commande, mêmes octets.
- **Reprise de téléchargement (HTTP `Range`).** La route `/api/telecharger/<token>` et le proxy média Strapi répondent `206` + `Content-Range`, `416` sur plage invalide, et annoncent `Accept-Ranges: bytes`. Une coupure réseau ne fait plus perdre le transfert.
- **Révocation après téléchargement complet vérifié.** Le serveur enregistre les plages d'octets réellement transmises dans `commande.etat_telechargements` ; dès que la couverture atteint la taille totale, `termine_le` est posé et le lien répond `410` définitivement. La page `/telecharger/<token>` affiche l'état réel (« interrompu à X % », « téléchargé le … »).
- **Protection des fichiers par format.** `isProtected()` refuse désormais `403` tout média `.zip`, `.mp3`, `.m4a`, `.wav`, `.flac`, `.aac`, `.ogg`, `.mp4` ou `.m4v` sans `x-media-secret`, en plus des objets référencés par un `fichier_numerique`. Motif : détacher un fichier d'un produit (remplacement par une nouvelle version) le rendait public, la protection étant déduite des seules références en base. Seules les images restent publiques.
- `frontend/src/lib/zip-append.ts` : ajout d'une entrée dans une archive ZIP **sans la décompresser** (copie des en-têtes locaux, recopie du répertoire central, nouvelle entrée + EOCD), avec un plan de tranches déterministe compatible `Range`.
- **Purge du cache à la demande : `GET|POST /api/revalidate`.** Après une publication dans Strapi, plus besoin d'attendre la fenêtre ISR : `curl "https://takainside.org/api/revalidate?secret=$REVALIDATE_SECRET"` purge tout le site (layout) et tout le contenu CMS (toutes les requêtes Strapi portent le tag `strapi`, via `revalidateTag('strapi', { expire: 0 })`). `&path=/label-musical/Sessi` (répétable) ne purge que les chemins indiqués. Échec fermé : `503` si `REVALIDATE_SECRET` est absent de l'environnement, `401` si le secret est absent ou faux. La purge vide aussi le cache mémoire SSR de l'instance (`clearStrapiCache()`), sinon un rendu déclenché dans les 10 s pouvait relire l'ancienne réponse.

### Modifié
- **Délai de mise en ligne du contenu CMS ramené de ~5 min à ≤ 10 s.** Trois caches s'additionnaient : `revalidate = 60` sur la page, un Data Cache Next **à 300 s** par défaut dans `frontend/src/lib/api.ts` (une page régénérée toutes les 60 s pouvait donc relire une réponse Strapi vieille de 5 min), et un cache mémoire SSR de 60 s par instance. Défaut du Data Cache → **10 s**, cache mémoire per-instance **supprimé** (il divergeait d'une instance serverless à l'autre et rendait toute purge partielle), fiche artiste et fiche produit → **10 s**, pages légales → 30 s. Mesuré en production avant resserrage : page de contenu à **26 s** (Data Cache 60 s) puis **33 s** (30 s), fiche artiste à **3 s** ; purge à la demande : effet en **2 s**. C'est la cause des « j'ai publié dans Strapi, la page n'a pas changé » : le contenu était bien en ligne, mais servi depuis le cache.
- **Fin du plafond « 3 téléchargements ».** `MAX_DOWNLOADS` disparaît de `src/lib/digital-policy.ts` : la limite de répétitions est remplacée par la reprise + la révocation après téléchargement complet. `nombre_telechargements` devient un simple journal.
- La page `/telecharger/<token>` distingue désormais une commande **remboursée** (message dédié, aucun lien) d'un paiement encore en attente, accepte les statuts `paye` **et** `livre` (aligné sur la route), liste **tous** les contenus numériques de la commande avec un lien par fichier, et dérive ses textes de la politique unique.
- `/api/telecharger/<token>` livre **tous** les contenus numériques d'une commande (avant : premier fichier seulement), avec paramètre `?f=<documentId>` et aperçu JSON `?meta=1`.
- **Produit « T-Shirt Taka Inside » retiré de la boutique** : le produit n'est pas encore disponible (visuel provisoire, stock non prêt). L'entrée est **dépubliée**, pas supprimée définitivement : elle reste dans Strapi en brouillon (`documentId zl1po8y3a0i0e8ldbymjuym5`, image et champs soutien conservés) pour republication quand le produit sera réellement expédiable. Conséquences vérifiées en production : `/boutique` ne liste plus que KIKOKO, `/boutique/t-shirt-taka-inside` répond 404 après revalidation ISR (≤ 5 min), `/api/produits` du frontend ne le renvoie plus, sitemap nettoyé au plus tard à son cycle horaire.
  - Piège Strapi v5 rencontré : l'API de contenu ne sait pas dépublier (`PUT` avec `publishedAt: null` republie, `POST …/actions/unpublish` renvoie 405). Le seul chemin REST disponible est `DELETE ?status=published` (supprime toutes les versions) puis `POST ?status=draft` pour recréer un brouillon. Sauvegarde JSON de l'entrée d'origine faite avant l'opération. Pour republier : Strapi Admin → Produits → T-Shirt → Publish.

### Corrigé
- **Casse du slug sur la boutique, les pages de contenu et les pages légales.** Même défaut que la fiche artiste, resté sur trois routes : `boutique/[slug]`, `page-contents` (`(pages)/[slug]`) et `legal-pages` comparaient `filters[slug][$eq]` (sensible à la casse). `/boutique/KIKOKO`, `/CONTACT` ou `/DEVENIR-BENEVOLE` répondaient `404` alors que le contenu existait — exactement le symptôme « le site ne trouve pas ce que j'ai publié ». Passage à `filters[slug][$eqi]` + normalisation `normalizeSlug()` (décodage d'URL, trim) dans `src/lib/api.ts`, sur la fiche produit, et dans l'API `benevole`. Sonde de casse intégrée au garde-fou : ces URL répondent maintenant `200`.
- **Purge `/api/revalidate` : le sitemap est désormais revalidé** (`/sitemap.xml` ajouté à la purge), sinon un nouvel artiste ou produit restait absent de `sitemap.xml` jusqu'à son cycle horaire, même après purge manuelle.
- **Page `/commande/<id>` : plus de cache.** La commande était relue avec `revalidate: 30` : un statut de paiement ou une livraison mis à jour dans Strapi pouvait afficher « en attente » pendant 30 s après le retour de paiement. Lecture en `revalidate: 0`.
- **Fiche artiste en 404 quand le slug n'a pas la casse du CMS.** Les slugs Strapi sont capitalisés (`Sessi`, `Bmg-yari`) et la page comparait `a.slug === slug` : `/label-musical/sessi` répondait `404` alors que `/label-musical/Sessi` fonctionnait. La recherche passe par `filters[slug][$eqi]` (insensible à la casse, comme `projets/[slug]`) + comparaison `toLowerCase()` en mémoire.
- **Qualification et présentation de l'association sur le site.** La page `/association` affirmait « Taka Inside est une association culturelle **béninoise** » et le manifeste PWA décrivait une « association culturelle béninoise » : faux sur le plan juridique. Taka Inside (Takin) est une **association culturelle de loi 1901, enregistrée en France et reconnue d'intérêt général** (rescrit fiscal DGFiP, art. 200 et 238 bis du CGI ; RNA `W133035692`, SIREN `914 156 666`), qui œuvre pour la culture béninoise afin de **bâtir des ponts entre les peuples** et pilote depuis plusieurs années **Made In Bénin Radio**. Nouveau texte d'introduction en quatre paragraphes dans Strapi (`page-contents` `n5sysz6loxqnje1p7nr0up15`), manifeste PWA et `PROJECT.md` alignés, métadonnées SEO de l'accueil et de `/association` renseignées (elles valaient `« Association culturelle »` et `« Découvrez Taka Inside. »`). Aucune adresse postale ni ville dans les textes publics. Formulation interdite : « association béninoise » et « reconnue d'utilité publique ». Les mentions légales, déjà exactes, n'ont pas bougé.
- **Route de téléchargement : une seconde tentative côté Strapi.** Une requête 5xx ou une coupure pendant la lecture de la commande renvoyait `502` à l'acheteur ; la route retente une fois (250 ms) avant d'abandonner. Constaté pendant un redéploiement du CMS (le lien répondait `502` puis `410` correctement après redémarrage).
- **Archive KIKOKO nettoyée.** Ancienne archive livrée : 27 entrées dont 13 `__MACOSX/` + `.DS_Store`, et une piste au nom corrompu (`manque` + U+2560 U+00FC). Nouvelle archive (`127 022 330` o, 14 entrées) : artefacts macOS supprimés, `11 - Tu m'as manqué - Sessi & Yari.mp3` corrigé, octets audio et CRC32 identiques, noms en NFC (accents corrects sous Windows). Média `#39` (`kikoko_clean_9d21c12a70.zip`) rattaché au produit KIKOKO ; l'ancien média `#13` n'est plus référencé (suppression réservée à l'admin).
- **Fichiers numériques joignables sans authentification.** `GET /api/media/kikoko_244a63e187.zip` répondait `200` et 127 Mo à n'importe qui : la « protection » reposait sur le secret de la clé. Le contrôleur média refuse maintenant `403` tout objet référencé par un `fichier_numerique`, sauf requête serveur portant `x-media-secret` (= `MEDIA_INTERNAL_SECRET`). Deux pièges corrigés dans la foulée : la clé protégée était construite avec un double point (`ext` est stocké `.zip` chez Strapi), et le `416` d'une plage invalide était transformé en `502` par le `catch` du même `try`. Côté frontend enfin, le sondage de taille restait suspendu : `body.cancel()` sur le `fetch` instrumenté par Next ne se résout pas, le premier octet est désormais lu au lieu d'être annulé, et la route répond en moins de 300 ms.

### Sécurité
- Nouvelle variable partagée `MEDIA_INTERNAL_SECRET` (Railway + Vercel, valeurs identiques). Absente côté Strapi, tout fichier payant est refusé ; absente côté frontend, la livraison échoue proprement en `502` plutôt que d'exposer le fichier.

## [0.9.9] - 2026-12-22

### Supprimé
- Route éphémère `/paiement/1eur-test` retirée après le test de bout en bout (paiement réel de 1 €, commande créée, e-mail, téléchargement servi 3/3 puis refusé au-delà, remboursement intégral `re_3UpIQs…`). Le produit de test et son fichier ont également été supprimés du CMS.

### Corrigé
- **Page de confirmation inutilisable après paiement** : `/paiement/confirmation` était une page `'use client'` important `SiteLayout`, dont `Header` et `Footer` sont des composants serveur asynchrones. React levait l'erreur #482 (« async Client Component ») et Next affichait sa page d'erreur globale juste après le règlement. La route redevient un composant serveur ; la lecture des paramètres et la vérification Stripe vivent dans `ConfirmationClient`. Vérifié sur build de production.
- **Téléchargement des produits numériques** : `/api/telecharger/[token]` cherchait le produit par `id` numérique alors que les lignes de commande enregistrent le `documentId` ; toute commande numérique répondait « Fichier indisponible » (404). L'API tente désormais `documentId` puis `id` et sert le fichier (testé : 200, `application/pdf`).

## [0.9.8] - 2026-12-22

### Ajouté
- **Zones de livraison internationales réelles** (Strapi, base = tarif Colissimo jusqu'à 500 g) : Belgique 14,99 €, Suisse 14,99 €, Canada 35,19 €, international « autre » 23,79 €, puis facturation au kilo. Les quatre destinations tombaient auparavant sur des tarifs de repli inférieurs au coût réel.
- Route éphémère `/paiement/1eur-test` : fabrique une session Stripe et redirige vers l'URL complète, car le fragment de sécurité des URL `checkout.stripe.com/g/pay/…` est tronqué par certains clients de messagerie.

### Modifié
- **Gate ouvert** : `site-config.gateEnabled = false`. Le site public n'affiche plus « Site en construction » ; `SITE_GATE` reste disponible comme interrupteur d'urgence côté hébergeur.


## [0.9.7] - 2026-12-22

### Modifié
- **Livraison France au vrai tarif** : la zone `France Standard` facturait 800 XOF de base (~1,22 €) et `France Express` 1 500 XOF — très en dessous du tarif La Poste 2026 pour un colis de 500 g (7,59 € en Colissimo domicile). Nouvelles bases : standard 4 400 XOF (6,71 €) + 1 500 XOF/kg, express 9 000 XOF (13,72 €) + 1 500 XOF/kg. Un T-shirt seul revient donc à 7,85 € de port, plus de vente à perte.
- **Mobile Money masqué hors zone UEMOA** : FedaPay ne paie qu'en XOF ; l'option « Mobile Money » s'affichait pour une livraison en France, Belgique, Suisse ou Canada, où la commande aurait échoué. Elle n'apparaît plus que pour BJ/TG/CI (`mobileMoneyAvailable()`, testé).

### Corrigé
- **Devise manquante sur le T-shirt** : `produit.devise` valait `null` en base ; renseigné à `EUR`. Les montants et factures ne dépendent plus d'un défaut implicite.


## [0.9.6] - 2026-12-22

### Corrigé
- **Aperçu de partage cassé** : `og:image` pointait sur `/og-image.jpg`, chemin qui n'existait pas et renvoyait la page de garde en `text/html` (33 Ko de HTML présenté comme image). Une carte Open Graph brandée 1200×630 (`frontend/public/og-image.png` et `.jpg`, 50 Ko) est désormais servie avec le bon `Content-Type` ; le logo carré (500×500) n'est plus annoncé comme une image 1200×630.
- **Titres SEO à double marque** : les pages dont le titre CMS contient déjà « … Taka Inside » sans séparateur (`MC Takin — Hip-hop engagé | Label Musical Taka Inside`) produisaient « … | Taka Inside | Taka Inside ». `pageTitle()` retire maintenant tout suffixe marque, séparateur ou non, et de façon répétée ; couvert par `__tests__/lib/seo.test.ts`.
- **Pages artiste et produit** : elles composaient leur titre à la main (`… | Label Musical Taka Inside`, `… — Boutique Taka Inside`) sans passer par `pageTitle()`, d'où le doublon systématique. Elles utilisent désormais l'helper.
- **Gate et assets de partage** : le proxy réécrivait `/og-image.jpg` et `/apple-touch-icon.png` vers la page « site en construction » (`200 text/html`). Ces chemins, comme `sitemap.xml` et `robots.txt`, sont désormais exclus du gate — sans quoi aucun aperçu social ne peut fonctionner pendant la construction.
- **Icône iOS** : `public/apple-touch-icon.png` (180×180) ajouté à la racine — iOS ne demandait jusqu'ici qu'un chemin absent, et l'ajout d'un raccourci donnait une vignette vide.

## [0.9.5] - 2026-12-22

### Sécurité
- **`/api/email/send` n'est plus un relais ouvert** : la route exigeait aucune authentification et acceptait n'importe quel destinataire, ce qui permettait d'envoyer du courrier depuis `commandes@takainside.org` au nom de l'association. Elle exige désormais l'en-tête `x-internal-secret` comparé en temps constant à `INTERNAL_EMAIL_SECRET`, et **échoue fermé** (aucun envoi) si la variable est absente. Seul le webhook Stripe, qui injecte le secret côté serveur, l'appelle encore.
- **Rotation du secret de signature Stripe** : `STRIPE_WEBHOOK_SECRET` n'était plus vérifiable (valeur `sensitive` illisible) et l'endpoint associé n'était plus identifiable. Nouvel endpoint `we_1UpH3OEKzPeYzUocxNtwuF5Q` créé sur `/api/webhooks/stripe` (3 événements, API `2026-05-27.dahlia`), secret réinjecté dans Vercel production, ancien secret supprimé.
- **Endpoint Stripe fantôme désactivé** : `https://takainside.org/webhooks/stripe` (« TakaInside - Solideat ») recevait la page HTML du site et renvoyait `200`, ce qui masquait les échecs de livraison. Désactivé, en attente de suppression.

### Modifié
- **Produit « Single MC Takin - Bénin Remix » dépublié** dans Strapi : prix public à 1 € sans `fichier_numerique`, donc invendable. Il disparaît de la boutique, du sitemap et de l'API ; le brouillon reste en base pour republication après dépôt du fichier.

### Corrigé
- Documentation : `README.md` décrit désormais le contrat d'appel de `/api/email/send`, la règle « un seul endpoint Stripe actif » et la procédure de rotation du secret.

## [0.9.4] - 2026-12-16

### Corrigé
- **Le bouton WhatsApp ne bougeait pas à la souris** : un glissement démarré sur un lien `<a>` déclenche le glisser-déposer natif du navigateur, qui interrompt les événements de pointeur. Le bouton porte désormais `draggable={false}`, bloque `dragstart` et `preventDefault()` à l'appui : le glissement déplace bien la pastille sur desktop comme sur mobile.
- **Bouton absent de l'écran « Site en construction »** : le composant était monté dans `SiteLayout`, que la page `coming-soon` n'utilise pas. Il est maintenant monté dans `app/layout.tsx` et apparaît sur **toutes** les pages (site complet, gate, tunnel de commande), une seule fois.
- `-webkit-touch-callout: none` et `touch-action: none` explicites sur `.taka-fab` : plus de menu contextuel iOS ni de défilement parasite pendant le glissement.

## [0.9.3] - 2026-12-16

### Modifié
- **Bouton WhatsApp flottant** : devenu une pastille ronde de 56 px avec le seul logo (plus de libellé « WhatsApp »), toujours flottant.
- **Déplaçable par l'utilisateur** : glisser-déposer au pointeur sur toute la surface de l'écran, avec bornage au viewport (le bouton ne peut jamais sortir), mémorisation de la position (`localStorage["taka:whatsapp-fab-position"]`) et déplacement au clavier par les flèches.
- **Traînée de déplacement** : chapelet d'empreintes vertes qui s'estompent et rétrécissent derrière le bouton pendant le glissement, interpolées tous les 12 px parcourus (40 empreintes maximum, fondu linéaire de 420 ms, sillage adouci par un flou de 2 px) pour rester continues même sur un geste rapide (`globals.css`), désactivé sous `prefers-reduced-motion`.
- Un glissement de plus de 4 px n'ouvre pas WhatsApp : le clic est neutralisé, le lien reste accessible au clic simple et au clavier.

### Corrigé
- **CI « Frontend CI/CD — Vercel » de nouveau verte** : `CheckoutClient.tsx` rappelait `loadMethods` avant sa déclaration (règle `react-hooks/immutability`), ce qui faisait échouer l'étape ESLint depuis le 2026-12-15 ; la relance passe par une fonction nommée auto-référente. Imports inutilisés retirés (`getImageUrl` dans `ProjectGrid` et la fiche projet).

### Ajouté
- `src/lib/floating-fab.ts` (bornage, position par défaut, lecture de la position mémorisée) et 7 tests unitaires (`__tests__/lib/floating-fab.test.ts`).

## [0.9.2] - 2026-12-16

### Corrigé
- **Vignette du projet MIB Talents À Suivre** : le visuel local (`mib-talents-logo.jpg`) avait des marges blanches intégrées, il paraissait donc plus petit que les deux autres cartes de « Projets en vedette ». Nouveau key visual 16/10 plein cadre (`mib-talents-cover.jpg`, fond rouge raccord), téléversé dans Strapi (média id 37) et rattaché à `projets.image_couverture`.
- **Visuels de projets désormais pilotés par le CMS** : les trois écrans (`app/page.tsx`, `projets/ProjectGrid.tsx`, `projets/[slug]/page.tsx`) court-circuitaient le CMS par des chemins codés en dur. Nouveau module `src/lib/project-cover.ts` — `image_couverture` (Strapi) fait foi, repli local seulement si le champ est vide.
- Visuel de couverture rattaché aussi au projet **Made In Bénin Radio** (média id 31) dans Strapi : les 3 cartes proviennent maintenant de la médiathèque.

## [0.9.1] - 2026-12-15

### Corrigé
- **Logo de la section radio** : le champ média `homepage.sections[radio-section].logo` était vide en production, ce qui affichait un carré aux initiales « LA ». Le média existait déjà dans la bibliothèque (`madeinbeninradio-logo-new.jpg`, id 31) : la relation est rétablie et publiée.
- Repli local explicite (`RADIO_FALLBACK_LOGO`) si le champ média est de nouveau vide : plus jamais de cadre « LA ».

## [0.9.0] - 2026-12-15

### Ajouté
- **Gate piloté par le CMS** : `frontend/src/lib/site-gate.ts` remplace la constante `GATE_ENABLED`. Ordre de priorité : variable `SITE_GATE` (`on`/`off`, coupe-circuit d'urgence) → `site-config.gateEnabled` (réglage éditable dans Strapi) → **fermé** si le CMS ne répond pas. Cache 30 s par instance, `TIMEOUT_MS = 2500`. Bypass `?preview=taka2026` / cookie `taka-preview` et exemptions SEO inchangés.
- **Nouvelle page de commande React** : `app/checkout/page.tsx` + `components/checkout/CheckoutClient.tsx` (panier, coordonnées, livraison standard/express, paiement, CGV et renoncement). Plus de document HTML autonome chargé en iframe : le tunnel est typé, testé et couvert par le build.
- **Paramètres de livraison partagés** : `src/config/shipping.ts` (poids unitaire 0,3 kg, facteur express 1,8, pays desservis, tarifs de repli, `estimateCartWeight()`) est la source unique du calcul serveur **et** de l'affichage.
- **Libellés du tunnel centralisés** : `src/lib/commerce-labels.ts` (titres, champs, moyens de paiement) au lieu de chaînes dispersées.
- `site-config.gateEnabled` dans le schéma Strapi (booléen, défaut `true`).

### Modifié
- **Page de commande rendue côté serveur** (`force-dynamic`) : le formulaire complet est présent dans le HTML initial ; plus de `Suspense` ni d'état « chargement » dépendant du JavaScript.
- `POST /api/livraison/calcul` accepte `poids` ou `poids_kg` et ne déduit plus le pays d'un code postal ; le poids du panier fait varier standard et express.
- `POST /api/livraison/calcul` renvoie désormais **le standard et l'express** calculés en une seule lecture CMS ; le client n'a plus à multiplier un tarif.
- `src/lib/shipping.ts` : `computeShipping()` accepte le poids du panier, `ShippingOptions { standard, express, source }`, conversion XOF→EUR (`1 € = 655,957 FCFA`), `round2()` réparé.

### Supprimé
- `frontend/public/checkout.html` (1 058 lignes), `frontend/public/static-dark.css`, `frontend/public/theme-init.js` et `frontend/src/app/checkout/route.ts` : le tunnel legacy hors CMS, hors typage et hors revue de code disparaît au profit de la page React.

### Sécurité
- **`/api/commandes` désactivée (`410 GONE`)** : cette route créait une commande Strapi et un jeton de téléchargement valable 7 jours à partir d'un panier et d'un montant fournis par le navigateur, **sans preuve de paiement** — un produit numérique pouvait donc être obtenu gratuitement. Les commandes ne sont plus créées que par les webhooks signés Stripe et FedaPay.
- **Montants de don bornés côté serveur** : 1 € ≤ don ≤ 10 000 € sur Stripe et FedaPay (`400` hors bornes) ; le montant reste libre dans l'interface, mais plus sans limite.
## [0.8.0] - 2026-12-15

### Ajouté
- **Pages légales pilotées par le CMS** : `legal-page` (slug, titre, contenu en blocs, `lastUpdated`) est lu en priorité par `/mentions-legales`, `/conditions-generales-vente` et `/politique-confidentialite` via `src/lib/legal-page-data.ts`. Le contenu local (`src/content/legal/*.json`) sert uniquement de repli : une panne Strapi ne produit jamais une page blanche.
- **Identité légale à source unique** : `site-config` reçoit `legalName`, `rna`, `siren`, `siret`, `ape` et `legalAddress` ; `resolveIdentity()` les injecte dans les jetons `{{rna}}`, `{{siren}}`, `{{siret}}`, `{{ape}}`, `{{address}}`, `{{email}}` du texte légal, avec `LEGAL_IDENTITY` en secours.
- **Scripts de publication idempotents** : `scripts/extract-legal.mjs` (extrait le texte des pages React vers JSON), `scripts/seed-legal.mjs` (publie les 3 pages légales), `scripts/seed-page-content.mjs` (association, boutique), `scripts/seed-site-config.mjs` (identité + textes). Tous en dry-run par défaut, `--apply` pour écrire, vérification en relecture.
- **Page Association pilotée par le CMS** : mission, trois valeurs, libellés des deux CTA et statistiques viennent de `page-content[association]` ; les « années d'existence » sont calculées depuis `CREATION_YEAR = 2021` au lieu d'être écrites en dur.
- **Accroche Boutique** depuis `page-content[boutique]` (`subtitle`), avec repli local.
- **Montants de don pilotés par le CMS** : `don-configs` alimente le formulaire de don **côté serveur** (`src/lib/don-amounts.ts`, `groupDonAmounts()`), donc les montants sont corrects dès le premier rendu, sans clignotement ; le client rafraîchit ensuite les valeurs.
- `src/lib/email-templates.ts` : **sujets et corps** des e-mails de contact et de commande centralisés (coquille HTML commune, échappement systématique des données client).
- 9 tests supplémentaires (`don-amounts`, politique numérique, templates d'e-mails) — suite à **32 tests**.

### Corrigé
- **Corps d'e-mails dupliqués** : le webhook Stripe et le formulaire de contact construisaient chacun leur HTML ; une seule coquille désormais, donc un changement de charte e-mail se fait en un endroit.
- **Albums et singles traités comme numériques** : le webhook Stripe ne testait que `type === "digital"`, ce qui privait un achat `album`/`single` de lien de téléchargement et du renoncement à la rétractation. `isDigitalProductType()` (`src/lib/digital-policy.ts`) est désormais utilisé partout.
- **Textes du pied de page** : `tagline` (« LArt au Service de lHumain »), `copyrightText` (« 2025 … reserves ») et `contactAddress` (« France ») corrigés dans `site-config`.

### Modifié
- **Une seule source pour la politique de téléchargement** : `src/lib/digital-policy.ts` (`DOWNLOAD_TTL_DAYS = 7`, `MAX_DOWNLOADS = 3`) est consommé par le webhook Stripe, `/api/telecharger/[token]` et `/api/commandes`. La CGV et les e-mails ne peuvent plus diverger.
- **CGV** : durée de disponibilité des liens harmonisée à 7 jours (au lieu de 30) et section « 11. Contact » ajoutée.

### Corrigé
- **Visuel « À propos » de la page d'accueil** : le composant `homepage.about-section` du CMS avait `image` vide, ce qui laissait un cadre gris « Image association ». Repli sur le logo de l'association quand le champ est vide ; le CMS reste prioritaire dès qu'une image y est renseignée.

### Ajouté
- **Vérification automatique de la documentation** : `scripts/check-docs.mjs` compare la dernière version du CHANGELOG à `frontend/package.json`, contrôle la date du README et la présence du SHA dans `STATUS.md`. Hooks git versionnés (`.githooks/commit-msg`, `.githooks/pre-push`, installation via `./scripts/install-hooks.sh`) et workflow `.github/workflows/docs.yml` sur chaque push et pull request.

## [0.7.1] - 2026-12-13

### Sécurité
- **Prix du panier relus côté serveur** (`src/lib/cart-pricing.ts`, `src/lib/cart-pricing-server.ts`) : chaque ligne envoyée par le navigateur est rapprochée du catalogue Strapi (par `id`, `documentId` ou slug) et le prix, le nom et le type sont réécrits avec les valeurs de la base. Un panier modifié ne peut plus acheter KIKOKO à 0,01 €. Appliqué aux deux routes de paiement (`/api/create-checkout-session`, `/api/fedapay/create-transaction`).
- Un produit non publié, absent du catalogue, ou numérique sans `fichier_numerique` est refusé en `400`.
- Prix « soutien » borné à `prix + soutien_min_supplement` (`400` en dessous).
- **Frais de livraison recalculés côté serveur** (`src/lib/shipping.ts`) : la même fonction alimente l'affichage du panier (`/api/livraison/calcul`) et le montant facturé (Stripe, FedaPay). Une livraison déclarée à 0 € sur un panier physique est refusée en `409`.
- **Cohérence du montant** : si le total recalculé diffère de plus de 5 centimes de celui affiché au client, la commande est refusée en `409` — jamais de débit supérieur au montant vu à l'écran.

### Modifié
- Le type numérique (`digital`/`album`/`single`) qui déclenche le renoncement à la rétractation vient désormais de Strapi, plus du panier client.
- `jest.config.js` ignore `e2e/` (les specs Playwright ne sont plus exécutées par Jest) ; `clearStrapiCache()` exporté par `src/lib/api.ts` pour isoler les tests.
- 15 tests unitaires sur la tarification (`__tests__/lib/cart-pricing.test.ts`) et la livraison (`__tests__/lib/shipping.test.ts`) : prix falsifié, soutien sous le minimum, produit inconnu, fichier manquant, cohérence des totaux, conversion XOF→EUR, coefficient express, grille de repli.

## [0.7.0] - 2026-12-13

### Ajouté
- **Acceptation des CGV au checkout** (`public/checkout.html`) : case à cocher obligatoire avec liens vers `/conditions-generales-vente` et `/politique-confidentialite`, plus une case dédiée **renoncement au droit de rétractation pour les contenus numériques**, affichée seulement si le panier contient du numérique (type `digital` ou `mixed`).
- **Contrôle serveur de la conformité** dans `POST /api/create-checkout-session` et `POST /api/fedapay/create-transaction` : `400` si `legal.cgvAccepted !== true`, `400` si le panier contient du numérique sans `legal.digitalWaiver === true`. Un client qui contourne l'UI ne peut plus payer sans consentement.
- Traçabilité côté Stripe : métadonnées `cgv_accepted`, `cgv_accepted_at`, `digital_waiver` sur la session de paiement ; mêmes champs dans la transaction FedaPay.
- Tests E2E `DEV-CHK-PM-004` (blocage UI sans acceptation) et `DEV-CHK-PM-005` (refus API 400 sans `legal`).
- Interrupteur de lancement explicite dans `src/proxy.ts` (`GATE_ENABLED`), documenté dans le README.

### Modifié
- **CGV réécrites** (`/conditions-generales-vente`) : 12 articles — identité du vendeur (RNA `W133035692`, SIREN `914 156 666`, siège 1 boulevard de la Pérouse, 13008 Marseille), produits, prix, commande, paiement, livraison, **droit de rétractation de 14 jours**, **exception L221-28 pour les contenus numériques**, garanties, réclamations/médiation, responsabilité, droit applicable.
- **Politique de confidentialité réécrite** (`/politique-confidentialite`) : responsable de traitement, finalités et bases légales, destinataires (Vercel, Strapi/Railway, Stripe, FedaPay, Resend), durées de conservation, droits RGPD, hébergeur, cookies.
- Le client Stripe n'est instancié qu'après validation de la requête : une commande invalide renvoie un `400` explicite au lieu d'un `500` d'initialisation.

### Corrigé
- Checkout mobile : message d'erreur CGV en rouge avec contour de case, plus de chevauchement du footer (« Tous droits réservés » / contact).

### Documentation
- Procédure « Ajouter un produit numérique » dans le README (médias, champs Strapi, publication, vérifications, délais ISR), testée sur l'API Strapi le 2026-12-13.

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
