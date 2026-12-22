/**
 * Ajout d'un fichier (le reçu) à une archive ZIP déjà stockée, **sans jamais la
 * décompresser**.
 *
 * Principe : on recopie à l'identique tout l'en-tête local et les données de
 * l'archive d'origine, on insère juste avant le répertoire central l'entrée du
 * reçu, on recopie le répertoire central tel quel (ses décalages restent
 * valides puisque les octets précédents n'ont pas bougé), puis on ajoute
 * l'entrée du reçu et un nouveau répertoire de fin.
 *
 * Coût : aucune décompression, aucun buffer complet — uniquement un
 * déplacement d'octets. Le plan produit est **déterministe** : les mêmes
 * entrées donnent les mêmes octets aux mêmes positions, ce qui rend la reprise
 * d'un téléchargement interrompu (`Range`) sûre.
 */

export type Slice =
  | { kind: "input"; outStart: number; length: number; inputStart: number }
  | { kind: "literal"; outStart: number; length: number; bytes: Uint8Array };

export interface ArchivePlan {
  total: number;
  slices: Slice[];
}

export interface ZipTail {
  size: number;
  cdStart: number;
  cdSize: number;
  count: number;
}

/* ------------------------------- CRC32 -------------------------------- */

let CRC_TABLE: Uint32Array | null = null;

function crcTable(): Uint32Array {
  if (CRC_TABLE) return CRC_TABLE;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  CRC_TABLE = table;
  return table;
}

export function crc32(bytes: Uint8Array, seed = 0): number {
  const table = crcTable();
  let c = (seed ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* ------------------------------ en-têtes ------------------------------ */

function dosDateTime(date: Date): { time: number; date: number } {
  const d = Number.isNaN(date.getTime()) ? new Date(2026, 0, 1) : date;
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date: day };
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function writeU32(out: Uint8Array, offset: number, value: number): void {
  out[offset] = value & 0xff;
  out[offset + 1] = (value >>> 8) & 0xff;
  out[offset + 2] = (value >>> 16) & 0xff;
  out[offset + 3] = (value >>> 24) & 0xff;
}

function writeU16(out: Uint8Array, offset: number, value: number): void {
  out[offset] = value & 0xff;
  out[offset + 1] = (value >>> 8) & 0xff;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
  date?: Date;
}

/** En-tête local + données, méthode « store » (aucune compression). */
export function localRecord(entry: ZipEntry): Uint8Array {
  const name = utf8(entry.name);
  const { time, date } = dosDateTime(entry.date || new Date());
  const crc = crc32(entry.data);
  const head = new Uint8Array(30 + name.length);
  writeU32(head, 0, 0x04034b50);
  writeU16(head, 4, 20);
  writeU16(head, 6, 0x0800); // UTF-8
  writeU16(head, 8, 0); // store
  writeU16(head, 10, time);
  writeU16(head, 12, date);
  writeU32(head, 14, crc);
  writeU32(head, 18, entry.data.length);
  writeU32(head, 22, entry.data.length);
  writeU16(head, 26, name.length);
  writeU16(head, 28, 0);
  head.set(name, 30);
  const out = new Uint8Array(head.length + entry.data.length);
  out.set(head, 0);
  out.set(entry.data, head.length);
  return out;
}

/** Entrée de répertoire central (46 octets + nom). */
export function centralRecord(entry: ZipEntry, localOffset: number, crc: number): Uint8Array {
  const name = utf8(entry.name);
  const { time, date } = dosDateTime(entry.date || new Date());
  const out = new Uint8Array(46 + name.length);
  writeU32(out, 0, 0x02014b50);
  writeU16(out, 4, 20); // version made by
  writeU16(out, 6, 20); // version needed
  writeU16(out, 8, 0x0800);
  writeU16(out, 10, 0); // store
  writeU16(out, 12, time);
  writeU16(out, 14, date);
  writeU32(out, 16, crc);
  writeU32(out, 20, entry.data.length);
  writeU32(out, 24, entry.data.length);
  writeU16(out, 28, name.length);
  writeU16(out, 30, 0); // extra
  writeU16(out, 32, 0); // comment
  writeU16(out, 34, 0); // disk
  writeU16(out, 36, 0); // internal attrs
  writeU32(out, 38, 0); // external attrs
  writeU32(out, 42, localOffset);
  out.set(name, 46);
  return out;
}

function endOfCentralDirectory(count: number, cdSize: number, cdOffset: number): Uint8Array {
  const out = new Uint8Array(22);
  writeU32(out, 0, 0x06054b50);
  writeU16(out, 4, 0);
  writeU16(out, 6, 0);
  writeU16(out, 8, count);
  writeU16(out, 10, count);
  writeU32(out, 12, cdSize);
  writeU32(out, 16, cdOffset);
  writeU16(out, 20, 0);
  return out;
}

/* --------------------------- lecture de fin --------------------------- */

/**
 * Lit la fin d'une archive (les 66 000 derniers octets suffisent) et repère le
 * répertoire central. Renvoie null si l'archive est illisible ou en ZIP64.
 */
export function parseZipTail(tail: Uint8Array, size: number): ZipTail | null {
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (
      tail[i] === 0x50 &&
      tail[i + 1] === 0x4b &&
      tail[i + 2] === 0x05 &&
      tail[i + 3] === 0x06
    ) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;

  const readU32 = (o: number) =>
    (tail[o] | (tail[o + 1] << 8) | (tail[o + 2] << 16) | (tail[o + 3] << 24)) >>> 0;
  const readU16 = (o: number) => tail[o] | (tail[o + 1] << 8);

  const count = readU16(eocd + 10);
  const cdSize = readU32(eocd + 12);
  const cdOffset = readU32(eocd + 16);

  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) return null;
  if (cdOffset + cdSize > size) return null;
  if (cdOffset <= 0) return null;

  return { size, cdStart: cdOffset, cdSize, count };
}

/* ------------------------------- plans -------------------------------- */

/** Archive d'origine + une entrée ajoutée (le reçu). */
export function planAppend(orig: ZipTail, entry: ZipEntry): ArchivePlan {
  const local = localRecord(entry);
  const central = centralRecord(entry, orig.cdStart, crc32(entry.data));
  const eocd = endOfCentralDirectory(orig.count + 1, orig.cdSize + central.length, orig.cdStart + local.length);

  const slices: Slice[] = [
    { kind: "input", outStart: 0, length: orig.cdStart, inputStart: 0 },
    { kind: "literal", outStart: orig.cdStart, length: local.length, bytes: local },
    { kind: "input", outStart: orig.cdStart + local.length, length: orig.cdSize, inputStart: orig.cdStart },
  ];
  let cursor = orig.cdStart + local.length + orig.cdSize;
  slices.push({ kind: "literal", outStart: cursor, length: central.length, bytes: central });
  cursor += central.length;
  slices.push({ kind: "literal", outStart: cursor, length: eocd.length, bytes: eocd });
  cursor += eocd.length;

  return { total: cursor, slices };
}

/** Fichier seul (mp3…) emballé dans une archive avec le reçu. */
export function planWrap(
  fileName: string,
  fileSize: number,
  fileCrc: number,
  fileDate: Date,
  receipt: ZipEntry,
): ArchivePlan {
  const fileEntry: ZipEntry = { name: fileName, data: new Uint8Array(0), date: fileDate };
  const fileLocalHead = localRecord({ ...fileEntry, data: new Uint8Array(0) });
  // L'en-tête local du fichier doit porter les tailles réelles : on le réécrit.
  writeU32(fileLocalHead, 18, fileSize);
  writeU32(fileLocalHead, 22, fileSize);
  writeU32(fileLocalHead, 14, fileCrc);

  const centralFile = centralRecord({ ...fileEntry, data: new Uint8Array(0) }, 0, fileCrc);
  writeU32(centralFile, 20, fileSize);
  writeU32(centralFile, 24, fileSize);

  const receiptLocal = localRecord(receipt);
  const receiptCentral = centralRecord(receipt, fileLocalHead.length + fileSize, crc32(receipt.data));

  const cdSize = centralFile.length + receiptCentral.length;
  const cdOffset = fileLocalHead.length + fileSize + receiptLocal.length;
  const eocd = endOfCentralDirectory(2, cdSize, cdOffset);

  const slices: Slice[] = [
    { kind: "literal", outStart: 0, length: fileLocalHead.length, bytes: fileLocalHead },
    { kind: "input", outStart: fileLocalHead.length, length: fileSize, inputStart: 0 },
  ];
  let cursor = fileLocalHead.length + fileSize;
  slices.push({ kind: "literal", outStart: cursor, length: receiptLocal.length, bytes: receiptLocal });
  cursor += receiptLocal.length;
  slices.push({ kind: "literal", outStart: cursor, length: centralFile.length, bytes: centralFile });
  cursor += centralFile.length;
  slices.push({ kind: "literal", outStart: cursor, length: receiptCentral.length, bytes: receiptCentral });
  cursor += receiptCentral.length;
  slices.push({ kind: "literal", outStart: cursor, length: eocd.length, bytes: eocd });
  cursor += eocd.length;

  return { total: cursor, slices };
}

/** Tranches du plan qui recouvrent [start, end] (bornes incluses, sortie). */
export function slicesForRange(plan: ArchivePlan, start: number, end: number): Slice[] {
  const out: Slice[] = [];
  for (const slice of plan.slices) {
    const sliceStart = slice.outStart;
    const sliceEnd = slice.outStart + slice.length - 1;
    if (sliceEnd < start || sliceStart > end) continue;
    const from = Math.max(start, sliceStart);
    const to = Math.min(end, sliceEnd);
    const offsetInSlice = from - sliceStart;
    if (slice.kind === "input") {
      out.push({
        kind: "input",
        outStart: from,
        length: to - from + 1,
        inputStart: slice.inputStart + offsetInSlice,
      });
    } else {
      out.push({
        kind: "literal",
        outStart: from,
        length: to - from + 1,
        bytes: slice.bytes.subarray(offsetInSlice, offsetInSlice + (to - from + 1)),
      });
    }
  }
  return out;
}
