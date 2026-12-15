/** Sujets et libellés partagés des e-mails transactionnels Taka Inside. */
export const EMAIL_BRAND = "Taka Inside";

export function contactEmailSubject(sujet: string, nom: string): string {
  return `[Contact ${EMAIL_BRAND}] ${sujet} - ${nom}`;
}

export function orderEmailSubject(needsInvoice: boolean, orderNumber: string): string {
  return needsInvoice
    ? `✅ Facture ${EMAIL_BRAND} — Commande #${orderNumber}`
    : `✅ Confirmation d'achat — ${EMAIL_BRAND}`;
}
