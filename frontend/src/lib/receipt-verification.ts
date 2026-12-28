import { createHmac } from "crypto";

/**
 * Code de vérification imprimé sur le reçu fiscal.
 *
 * Un reçu PDF se falsifie en deux minutes : la seule parade réaliste pour une
 * association, c'est de pouvoir répondre à « ce reçu est-il authentique ? » par
 * une vérification serveur. Le code est un HMAC du numéro de reçu et du montant,
 * calculé avec un secret qui ne quitte jamais le serveur : il ne se devine pas,
 * et il change si le montant est retouché.
 *
 * Ce n'est pas une signature électronique au sens eIDAS (elle demanderait un
 * certificat) : c'est une preuve d'émission, contrôlable sur
 * `/verifier-recu`.
 */

/** Alphabet Crockford : pas de I, L, O, U (confusions 1/0 à la saisie). */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function secret(): string {
  const value =
    process.env.RECEIPT_VERIFY_SECRET ||
    process.env.INTERNAL_EMAIL_SECRET ||
    "";
  if (!value) {
    throw new Error("RECEIPT_VERIFY_SECRET manquant : reçu non vérifiable");
  }
  return value;
}

/** Normalise un montant en euros pour que le calcul soit stable. */
function montantCle(montantEur: number): string {
  return (Math.round(montantEur * 100) / 100).toFixed(2);
}

/**
 * Code de 8 caractères (40 bits) — affiché par groupes de 4 : `7K2M-9XQF`.
 */
export function buildVerificationCode(numero: string, montantEur: number): string {
  const digest = createHmac("sha256", secret())
    .update(`${numero.trim().toUpperCase()}|${montantCle(montantEur)}`)
    .digest();
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of digest) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5 && out.length < 8) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    if (out.length === 8) break;
  }
  return out;
}

/** `7k2m 9xqf` → `7K2M9XQF` (tolère espaces, tirets, casse). */
export function normalizeVerificationCode(input: string): string {
  return String(input || "")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/U/g, "V");
}

/** Formatage lisible pour le PDF et les mails. */
export function formatVerificationCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Comparaison à temps constant, pour ne pas fuiter le code par le timing. */
export function verificationCodeMatches(
  numero: string,
  montantEur: number,
  candidate: string
): boolean {
  let expected: string;
  try {
    expected = buildVerificationCode(numero, montantEur);
  } catch {
    return false;
  }
  const given = normalizeVerificationCode(candidate);
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  }
  return diff === 0;
}

/** URL publique de contrôle, utilisée dans le PDF et les mails. */
export const VERIFICATION_URL = "https://takainside.org/verifier-recu";
