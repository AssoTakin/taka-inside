/**
 * Reçu fiscal de don (PDF) — document autonome remis au donateur.
 *
 * Un simple numéro de référence dans un e-mail ne constitue pas un reçu
 * fiscal : le donateur en a besoin pour obtenir sa réduction d'impôt, et
 * l'administration exige les mentions du Cerfa n° 11580*05 (organisme
 * bénéficiaire, qualité d'intérêt général, donateur, montant en chiffres et
 * en lettres, date du versement, identification de l'organisme émetteur).
 *
 * Génération sans dépendance, sur les primitives de `receipt.ts` (une page A4,
 * Helvetica en WinAnsi, encodage déterministe).
 */
import { LOGO_JPEG_B64, LOGO_JPEG_WIDTH, LOGO_JPEG_HEIGHT } from "./taka-logo";
import { VERIFICATION_URL } from "./receipt-verification";
import {
  PdfCanvas,
  PAGE_W,
  PAGE_H,
  MARGIN,
  winAnsi,
  concat,
  frenchDate,
  pdfString,
} from "./receipt";

export interface DonationReceiptData {
  numero: string;
  date: Date;
  /** Date de délivrance du reçu (mention Cerfa) ; par défaut, la date du versement. */
  dateDelivrance?: Date | null;
  donateurNom: string;
  donateurEmail: string;
  /** Adresse postale du donateur (mention Cerfa) lorsqu'elle est connue. */
  donateurAdresse?: string | null;
  pays?: string | null;
  montantEur: number;
  montantXof?: number | null;
  methode: string;
  frequence: string;
  reference?: string | null;
  /** Code de contrôle calculé par `receipt-verification.ts` (HMAC). */
  codeVerification?: string | null;
}

/** Montant en toutes lettres : « cent euros et cinquante centimes ». */
export function montantEnLettres(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const euros = Math.floor(safe);
  const centimes = Math.round((safe - euros) * 100);
  const eurosTexte = `${enLettres(euros)} ${euros > 1 ? "euros" : "euro"}`;
  if (centimes === 0) return eurosTexte;
  return `${eurosTexte} et ${enLettres(centimes)} centime${centimes > 1 ? "s" : ""}`;
}

const UNITES = [
  "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf",
  "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize",
  "dix-sept", "dix-huit", "dix-neuf",
];
const DIZAINES = [
  "", "", "vingt", "trente", "quarante", "cinquante", "soixante",
  "soixante-dix", "quatre-vingt", "quatre-vingt-dix",
];

function enLettres(n: number): string {
  if (n < 0) return `moins ${enLettres(-n)}`;
  if (n < 20) return UNITES[n];
  if (n < 100) {
    const d = Math.floor(n / 10);
    const u = n % 10;
    if (d === 7 || d === 9) {
      // soixante-dix / quatre-vingt-dix : on passe par 60 ou 80 + dizaine
      const base = d === 7 ? 60 : 80;
      const reste = n - base;
      const liaison = d === 7 && (reste === 1 || reste === 11) ? " et " : "-";
      return `${DIZAINES[d === 7 ? 6 : 8]}${liaison}${enLettres(reste)}`;
    }
    if (u === 0) return d === 8 ? "quatre-vingts" : DIZAINES[d];
    if (u === 1 && d !== 8) return `${DIZAINES[d]} et un`;
    return `${DIZAINES[d]}-${UNITES[u]}`;
  }
  if (n < 1000) {
    const c = Math.floor(n / 100);
    const r = n % 100;
    const cent = c === 1 ? "cent" : `${UNITES[c]} cent`;
    if (r === 0) return c === 1 ? "cent" : `${cent}s`;
    return `${cent} ${enLettres(r)}`;
  }
  if (n < 1_000_000) {
    const m = Math.floor(n / 1000);
    const r = n % 1000;
    const mille = m === 1 ? "mille" : `${enLettres(m)} mille`;
    return r === 0 ? mille : `${mille} ${enLettres(r)}`;
  }
  const millions = Math.floor(n / 1_000_000);
  const r = n % 1_000_000;
  const tete = millions === 1 ? "un million" : `${enLettres(millions)} millions`;
  return r === 0 ? tete : `${tete} ${enLettres(r)}`;
}

function euros(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  return `${value.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ")} EUR`;
}

export function buildDonationReceiptPdf(data: DonationReceiptData): Uint8Array {
  const canvas = new PdfCanvas();
  const date = Number.isNaN(data.date.getTime()) ? new Date() : data.date;

  const logoW = 46;
  const logoH = (logoW * LOGO_JPEG_HEIGHT) / LOGO_JPEG_WIDTH;
  canvas.image("Im1", MARGIN, PAGE_H - 66 - logoH, logoW, logoH);
  canvas.text(MARGIN + logoW + 14, PAGE_H - 76, 17, true, "TAKA INSIDE");
  canvas.text(MARGIN + logoW + 14, PAGE_H - 93, 9, false, "L'Art au Service de l'Humain");
  canvas.right(PAGE_W - MARGIN, PAGE_H - 72, 14, true, "REÇU DE DON");
  canvas.right(PAGE_W - MARGIN, PAGE_H - 89, 9, false, `N° ${data.numero}`);
  canvas.right(PAGE_W - MARGIN, PAGE_H - 101, 7.5, false, "Organisme d'intérêt général");
  canvas.rule(PAGE_H - 114);

  let y = PAGE_H - 138;
  canvas.text(MARGIN, y, 9, true, "ORGANISME BÉNÉFICIAIRE");
  const organisme = [
    "TAKA INSIDE — association déclarée (loi du 1er juillet 1901)",
    "SIRET 914 156 666 00010 — RNA W133035692",
    "1 boulevard de la Pérouse, 13008 Marseille, France",
    "Objet : production, promotion et diffusion de la culture béninoise",
    "Organisme d'intérêt général au sens des articles 200 et 238 bis du CGI",
    "kwabo@takainside.org — takainside.org",
  ];
  organisme.forEach((line, i) => canvas.text(MARGIN, y - 14 - i * 12, 8.5, false, line));

  y -= 100;
  canvas.rule(y);
  y -= 22;
  canvas.text(MARGIN, y, 9, true, "DONATEUR");
  canvas.text(MARGIN, y - 14, 8.5, false, data.donateurNom || "—");
  if (data.donateurAdresse) {
    canvas.text(MARGIN, y - 26, 8.5, false, data.donateurAdresse);
    canvas.text(MARGIN, y - 38, 8.5, false, data.donateurEmail || "—");
    if (data.pays) canvas.text(MARGIN, y - 50, 8.5, false, `Pays : ${data.pays}`);
  } else {
    canvas.text(MARGIN, y - 26, 8.5, false, data.donateurEmail || "—");
    if (data.pays) canvas.text(MARGIN, y - 38, 8.5, false, `Pays : ${data.pays}`);
  }

  y -= data.donateurAdresse ? 88 : 76;
  canvas.rule(y);
  y -= 22;
  canvas.text(MARGIN, y, 9, true, "VERSEMENT");
  canvas.text(MARGIN, y - 15, 8.5, false, `Date du versement : ${frenchDate(date)}`);
  canvas.text(MARGIN, y - 28, 8.5, false, `Forme du don : ${data.methode}`);
  canvas.text(MARGIN, y - 41, 8.5, false, `Fréquence : ${data.frequence}`);
  canvas.text(
    MARGIN,
    y - 54,
    8.5,
    false,
    "Affectation : non affecté — activités d'intérêt général de l'association"
  );

  y -= 62;
  canvas.right(PAGE_W - MARGIN, y, 12, true, `Montant : ${euros(data.montantEur)}`);
  canvas.text(MARGIN, y - 18, 8.5, false, "Montant en toutes lettres :");
  const lettres = montantEnLettres(data.montantEur);
  canvas.text(MARGIN, y - 31, 9, true, capitalise(lettres.slice(0, 78)));
  if (lettres.length > 78) {
    canvas.text(MARGIN, y - 43, 9, true, capitalise(lettres.slice(78, 156)));
  }
  if (data.montantXof) {
    canvas.text(
      MARGIN,
      y - 57,
      8,
      false,
      `Contre-valeur Mobile Money : ${Math.round(data.montantXof).toLocaleString("fr-FR")} FCFA`
    );
  }

  y = 330;
  canvas.rule(y + 24);
  canvas.text(MARGIN, y, 9, true, "AVANTAGE FISCAL");
  const fiscal = [
    "Ce don ouvre droit à une réduction d'impôt sur le revenu égale à 66 % du montant versé,",
    "dans la limite de 20 % du revenu imposable (article 200-1 b du code général des impôts).",
    "Donateur personne physique. Ce reçu doit être conservé et produit à l'administration",
    "fiscale à sa demande ; il ne peut être utilisé pour un autre versement.",
  ];
  fiscal.forEach((line, i) => canvas.text(MARGIN, y - 14 - i * 12, 8, false, line));

  y = 168;
  canvas.rule(y + 22);
  canvas.text(MARGIN, y, 8.5, false, `Fait à Marseille, le ${frenchDate(date)}`);
  const delivrance = data.dateDelivrance instanceof Date && !Number.isNaN(data.dateDelivrance.getTime()) ? data.dateDelivrance : date;
  canvas.right(PAGE_W - MARGIN, y + 34, 8, false, `Reçu délivré le ${frenchDate(delivrance)}`);
  canvas.text(MARGIN, y - 18, 8.5, true, "Pour TAKA INSIDE — Samuel Dokponou, Président");
  canvas.text(
    MARGIN,
    y - 31,
    8,
    false,
    "Reçu établi par voie électronique par l'organisme — takainside.org · kwabo@takainside.org"
  );
  if (data.reference) {
    canvas.right(PAGE_W - MARGIN, y, 8, false, `Réf. paiement ${data.reference.slice(0, 46)}`);
  }
  if (data.codeVerification) {
    canvas.text(
      MARGIN,
      y - 46,
      8,
      false,
      `Contrôle d'authenticité : ${VERIFICATION_URL} — code ${data.codeVerification}`
    );
  }
  canvas.text(
    MARGIN,
    64,
    7.5,
    false,
    "Reçu de don — Taka Inside, association loi 1901 · 1 boulevard de la Pérouse, 13008 Marseille · SIRET 914 156 666 00010"
  );

  const content = canvas.stream;
  const logo = Buffer.from(LOGO_JPEG_B64, "base64");

  const objects: Uint8Array[] = [
    winAnsi("<< /Type /Catalog /Pages 2 0 R >>"),
    winAnsi("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    winAnsi(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Im1 8 0 R >> >> /Contents 4 0 R >>`
    ),
    concat([winAnsi(`<< /Length ${content.length} >>\nstream\n`), content, winAnsi("endstream")]),
    winAnsi("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
    winAnsi("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),
    winAnsi(
      `<< /Title (Recu de don ${data.numero}) /Producer (Taka Inside) /CreationDate (${pdfString(date)}) >>`
    ),
    concat([
      winAnsi(
        `<< /Type /XObject /Subtype /Image /Width ${LOGO_JPEG_WIDTH} /Height ${LOGO_JPEG_HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.length} >>\nstream\n`
      ),
      logo,
      winAnsi("\nendstream"),
    ]),
  ];

  const chunks: Uint8Array[] = [winAnsi("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
  const offsets: number[] = [];
  let position = chunks[0].length;
  objects.forEach((body, index) => {
    const chunk = concat([winAnsi(`${index + 1} 0 obj\n`), body, winAnsi("\nendobj\n")]);
    offsets.push(position);
    chunks.push(chunk);
    position += chunk.length;
  });

  const xrefStart = position;
  const xrefLines = ["xref", `0 ${objects.length + 1}`, "0000000000 65535 f "];
  for (const offset of offsets) xrefLines.push(`${String(offset).padStart(10, "0")} 00000 n `);
  xrefLines.push(
    "trailer",
    `<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>`,
    "startxref",
    String(xrefStart),
    "%%EOF",
    ""
  );
  chunks.push(winAnsi(xrefLines.join("\n")));
  return concat(chunks);
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function donationReceiptFileName(numero: string): string {
  const clean = numero.replace(/[^A-Za-z0-9-]+/g, "-").toUpperCase();
  return `RECU-DON-${clean}-TAKA-INSIDE.pdf`;
}
