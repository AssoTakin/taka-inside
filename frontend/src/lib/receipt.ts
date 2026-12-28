/**
 * Reçu de commande (PDF) livré **à l'intérieur** de l'archive téléchargée.
 *
 * Génération minimaliste, sans dépendance : une page A4, deux polices
 * standard (Helvetica), encodage WinAnsi. Le contenu est **déterministe**
 * (aucun horodatage de génération, aucune métadonnée variable) : la même
 * commande produit toujours les mêmes octets, ce qui permet la reprise d'un
 * téléchargement interrompu sans fausser les positions.
 */

export interface ReceiptLine {
  nom: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
}

export interface ReceiptData {
  numero: string;
  dateAchat: Date;
  clientNom: string;
  clientEmail: string;
  pays?: string | null;
  lignes: ReceiptLine[];
  total: number;
  devise: string;
  moyenPaiement: string;
  reference?: string | null;
}

export const PAGE_W = 595;
export const PAGE_H = 842;
export const MARGIN = 56;

export function money(amount: number, devise: string): string {
  const value = Number.isFinite(amount) ? amount : 0;
  if (devise === "XOF" || devise === "FCFA") {
    return `${value.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;
  }
  return `${value.toFixed(2).replace(".", ",")} €`;
}

export function winAnsi(input: string): Uint8Array {
  const out = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const mapped = WINANSI_SPECIALS[char];
    if (mapped !== undefined) {
      out[i] = mapped;
      continue;
    }
    const code = input.charCodeAt(i);
    out[i] = code < 256 ? code : 0x3f; // '?'
  }
  return out;
}

/** Caractères typographiques hors Latin-1, codés selon WinAnsiEncoding. */
const WINANSI_SPECIALS: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  "‰": 0x89,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "œ": 0x9c,
  "Œ": 0x8c,
};

export function escapePdf(input: string): Uint8Array {
  const escaped = input.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  return winAnsi(escaped);
}

export class PdfCanvas {
  private ops: Uint8Array[] = [];

  text(x: number, y: number, size: number, bold: boolean, value: string): void {
    const font = bold ? "/F2" : "/F1";
    const parts: Uint8Array[] = [
      winAnsi(`BT ${font} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (`),
      escapePdf(value),
      winAnsi(") Tj ET\n"),
    ];
    this.ops.push(concat(parts));
  }

  right(rightX: number, y: number, size: number, bold: boolean, value: string): void {
    // Helvetica : largeur moyenne ~0,5 em — suffisant pour un alignement de reçu.
    const width = value.length * size * (bold ? 0.56 : 0.52);
    this.text(Math.max(MARGIN, rightX - width), y, size, bold, value);
  }

  rule(y: number, weight = 0.7): void {
    this.ops.push(
      winAnsi(`0.85 0.85 0.85 RG ${weight} w ${MARGIN} ${y.toFixed(1)} m ${PAGE_W - MARGIN} ${y.toFixed(1)} l S\n`),
    );
  }

  /** Place une image XObject (nom déclaré dans les ressources /XObject de la page). */
  image(name: string, x: number, y: number, width: number, height: number): void {
    this.ops.push(
      winAnsi(
        `q ${width.toFixed(1)} 0 0 ${height.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)} cm /${name} Do Q\n`,
      ),
    );
  }

  band(y: number, height: number): void {
    this.ops.push(winAnsi(`0.96 0.98 0.96 rg ${MARGIN} ${y.toFixed(1)} ${PAGE_W - 2 * MARGIN} ${height} re f 0 0 0 rg\n`));
  }

  get stream(): Uint8Array {
    return concat(this.ops);
  }
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

export function frenchDate(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${day} ${MOIS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function pdfString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `D:${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}Z`;
}

export function buildReceiptPdf(data: ReceiptData): Uint8Array {
  const canvas = new PdfCanvas();
  const dateAchat = Number.isNaN(data.dateAchat.getTime()) ? new Date(2026, 0, 1) : data.dateAchat;

  canvas.text(MARGIN, PAGE_H - 72, 17, true, "TAKA INSIDE");
  canvas.text(MARGIN, PAGE_H - 90, 9, false, "L'Art au Service de l'Humain — takainside.org");
  canvas.right(PAGE_W - MARGIN, PAGE_H - 72, 15, true, "REÇU");
  canvas.right(PAGE_W - MARGIN, PAGE_H - 90, 9, false, `Commande ${data.numero}`);
  canvas.rule(PAGE_H - 108);

  canvas.text(MARGIN, PAGE_H - 136, 10, true, "Client");
  canvas.text(MARGIN, PAGE_H - 152, 9, false, data.clientNom || "—");
  canvas.text(MARGIN, PAGE_H - 166, 9, false, data.clientEmail || "—");

  canvas.text(PAGE_W / 2, PAGE_H - 136, 10, true, "Date d'achat");
  canvas.text(PAGE_W / 2, PAGE_H - 152, 9, false, frenchDate(dateAchat));

  canvas.text(PAGE_W / 2, PAGE_H - 166, 10, true, data.pays ? "Pays" : "");
  if (data.pays) canvas.text(PAGE_W / 2, PAGE_H - 180, 9, false, data.pays);

  let y = PAGE_H - 220;
  canvas.band(y - 6, 22);
  canvas.text(MARGIN + 8, y, 9, true, "DÉSIGNATION");
  canvas.right(PAGE_W - MARGIN - 130, y, 9, true, "QTÉ");
  canvas.right(PAGE_W - MARGIN - 40, y, 9, true, "P.U.");
  canvas.right(PAGE_W - MARGIN - 8, y, 9, true, "TOTAL");
  y -= 28;

  for (const ligne of data.lignes) {
    canvas.text(MARGIN + 8, y, 9, false, ligne.nom.slice(0, 62));
    canvas.right(PAGE_W - MARGIN - 130, y, 9, false, String(ligne.quantite));
    canvas.right(PAGE_W - MARGIN - 40, y, 9, false, money(ligne.prixUnitaire, data.devise));
    canvas.right(PAGE_W - MARGIN - 8, y, 9, false, money(ligne.total, data.devise));
    y -= 18;
    if (y < 260) break;
  }

  y -= 6;
  canvas.rule(y);
  y -= 26;
  canvas.right(PAGE_W - MARGIN - 8, y, 11, true, `Total payé : ${money(data.total, data.devise)}`);

  y -= 44;
  canvas.text(MARGIN, y, 9, true, "Paiement");
  canvas.text(MARGIN, y - 15, 9, false, `Moyen : ${data.moyenPaiement}`);
  if (data.reference) canvas.text(MARGIN, y - 29, 8, false, `Référence : ${data.reference}`);

  y -= 72;
  canvas.text(MARGIN, y, 9, true, "Contenu numérique");
  const mentions = [
    "Ce reçu accompagne un contenu numérique livré par lien de téléchargement personnel.",
    "Conformément aux CGV acceptées au paiement, l'acheteur renonce à son droit de",
    "rétractation dès le premier téléchargement du contenu.",
    "Le lien de téléchargement est strictement personnel et non transférable.",
  ];
  mentions.forEach((mention, index) => {
    canvas.text(MARGIN, y - 15 - index * 13, 8, false, mention);
  });

  y = 110;
  canvas.rule(y + 18);
  canvas.text(MARGIN, y, 8, false, "Reçu généré automatiquement — justificatif d'achat, ne vaut pas facture fiscale.");
  canvas.text(MARGIN, y - 14, 8, false, "Taka Inside — kwabo@takainside.org — takainside.org");

  const content = canvas.stream;

  const objects: Uint8Array[] = [
    winAnsi("<< /Type /Catalog /Pages 2 0 R >>"),
    winAnsi("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    winAnsi(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    ),
    concat([
      winAnsi(`<< /Length ${content.length} >>\nstream\n`),
      content,
      winAnsi("endstream"),
    ]),
    winAnsi("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"),
    winAnsi("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"),
    winAnsi(`<< /Title (Recu ${data.numero}) /Producer (Taka Inside) /CreationDate (${pdfString(dateAchat)}) >>`),
  ];

  const header: Uint8Array[] = [winAnsi("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
  const offsets: number[] = [];
  let position = header[0].length;

  objects.forEach((body, index) => {
    const chunk = concat([winAnsi(`${index + 1} 0 obj\n`), body, winAnsi("\nendobj\n")]);
    offsets.push(position);
    header.push(chunk);
    position += chunk.length;
  });

  const xrefStart = position;
  const xrefLines = ["xref", `0 ${objects.length + 1}`, "0000000000 65535 f "];
  for (const offset of offsets) xrefLines.push(`${String(offset).padStart(10, "0")} 00000 n `);
  xrefLines.push("trailer", `<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>`, "startxref", String(xrefStart), "%%EOF", "");

  header.push(winAnsi(xrefLines.join("\n")));
  return concat(header);
}

export function receiptFileName(numero: string): string {
  const clean = numero.replace(/[^A-Za-z0-9-]+/g, "-").toUpperCase();
  return `RECU-COMMANDE-${clean}.pdf`;
}
