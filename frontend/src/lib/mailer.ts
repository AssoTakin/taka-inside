/**
 * Envoi d'e-mails transactionnels.
 *
 * Passe par la route interne /api/email/send (protégée par INTERNAL_EMAIL_SECRET)
 * qui détient la clé Resend. On vérifie la réponse du fournisseur : une clé
 * invalide ou un domaine non vérifié échouait silencieusement auparavant.
 */

export const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://takainside.org";

export type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  /** Pièces jointes (PDF de reçu, etc.). `content` est encodé en base64. */
  attachments?: { filename: string; content: string; contentType?: string }[];
};

export async function sendTransactionalEmail(props: TransactionalEmail): Promise<boolean> {
  const { to, subject, text, html, replyTo, attachments } = props;

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    console.warn("[Email] Adresse destinataire invalide — envoi annulé:", to);
    return false;
  }

  const internalSecret = process.env.INTERNAL_EMAIL_SECRET;
  if (!internalSecret) {
    console.error("[Email] INTERNAL_EMAIL_SECRET manquante : envoi annulé.");
    return false;
  }

  try {
    const res = await fetch(`${appUrl}/api/email/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": internalSecret,
      },
      body: JSON.stringify({
        to,
        subject,
        text,
        html,
        from: process.env.EMAIL_FROM || "Taka Inside <commandes@takainside.org>",
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(attachments && attachments.length ? { attachments } : {}),
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`[Email] Échec envoi à ${to} (${res.status}) : ${detail.slice(0, 400)}`);
      return false;
    }

    console.log("[Email] Envoyé à", to, "—", subject);
    return true;
  } catch (err) {
    console.error("[Email] Erreur réseau:", err);
    return false;
  }
}
