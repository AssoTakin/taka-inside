/**
 * Libellés du tunnel de commande.
 *
 * Raison d'être : ces textes étaient éparpillés dans un fichier HTML statique
 * de 1 058 lignes, hors CMS et hors revue de code. Ils sont ici centralisés
 * pour être relus, corrigés et traduits en un seul endroit, sans dupliquer de
 * logique. Les contenus réellement éditoriaux (pages, produits, e-mails)
 * restent dans Strapi.
 */

export const CHECKOUT_LABELS = {
  title: "Finaliser la commande",
  eyebrow: "Commande",
  emptyTitle: "Votre panier est vide",
  emptyText: "Parcourez la boutique pour découvrir les œuvres, albums et créations de Taka Inside.",
  emptyCta: "Voir la boutique",
  contactTitle: "Vos coordonnées",
  firstName: "Prénom",
  lastName: "Nom",
  email: "E-mail",
  phone: "Téléphone",
  deliveryTitle: "Livraison",
  country: "Pays",
  address: "Adresse",
  postalCode: "Code postal",
  city: "Ville",
  invoiceToggle: "J'ai besoin d'une facture (adresse de facturation)",
  paymentTitle: "Paiement",
  methodsLoading: "Chargement des moyens de paiement…",
  methodsError: "Impossible de charger les moyens de paiement.",
  retry: "Réessayer",
  summaryTitle: "Récapitulatif",
  subtotal: "Sous-total",
  shipping: "Livraison",
  shippingFree: "Offerte",
  shippingPending: "Calcul en cours…",
  total: "Total",
  legalTitle: "Avant de payer",
  cgvPrefix: "J'ai lu et j'accepte les",
  cgvLink: "conditions générales de vente",
  digitalWaiver:
    "Je demande l'accès immédiat au contenu numérique et reconnais renoncer expressément à mon droit de rétractation dès le début du téléchargement.",
  pay: "Payer",
  processing: "Redirection vers le paiement…",
  securePayment: "Paiement sécurisé. Vous serez redirigé vers le prestataire choisi.",
  cancelled: "Le paiement a été interrompu. Votre panier est conservé, vous pouvez réessayer.",
  legalErrorCgv: "Vous devez accepter les conditions générales de vente pour commander.",
  legalErrorWaiver:
    "Pour un contenu numérique, cochez la demande d'accès immédiat et le renoncement à la rétractation.",
  genericError: "Une erreur est survenue. Réessayez dans un instant.",
  supportBadge: "Soutien",
  digitalBadge: "Numérique",
  physicalBadge: "Physique",
  supportNote: "Prix libre — montant personnalisé",
  backToShop: "Continuer mes achats",
  remove: "Retirer",
  quantity: "Quantité",
} as const;

/** Libellés de repli si `/api/payment-methods` ne renvoie rien. */
export const PAYMENT_METHOD_FALLBACKS: Record<string, string> = {
  stripe: "Carte bancaire",
  fedapay: "Mobile Money (FedaPay)",
};

/** Libellés connus des moyens de paiement renvoyés par le CMS. */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  stripe: "Carte bancaire",
  card: "Carte bancaire",
  fedapay: "Mobile Money (FedaPay)",
  "mobile-money": "Mobile Money",
  mobile_money: "Mobile Money",
  paypal: "PayPal",
};

export function paymentMethodLabel(name: string): string {
  return PAYMENT_METHOD_LABELS[name] || name;
}

/** Code technique d'un moyen de paiement (le CMS peut renvoyer un libellé). */
export function paymentMethodCode(method: { code?: string; nom?: string; name?: string }): string {
  const raw = (method.code || method.nom || method.name || "").toLowerCase();
  if (raw.includes("stripe") || raw.includes("carte")) return "stripe";
  if (raw.includes("feda") || raw.includes("mobile")) return "fedapay";
  return raw;
}

/** Pays où le Mobile Money (FedaPay, XOF) est réellement utilisable. */
export const MOBILE_MONEY_COUNTRIES = ["BJ", "TG", "CI"] as const;

/** Un client livré en France, Belgique, Suisse ou Canada ne peut pas payer
 *  par Mobile Money : afficher l'option ferait échouer la commande chez FedaPay. */
export function mobileMoneyAvailable(country: string): boolean {
  return (MOBILE_MONEY_COUNTRIES as readonly string[]).includes(String(country || "").toUpperCase());
}
