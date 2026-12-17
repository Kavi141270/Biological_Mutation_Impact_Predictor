export interface ParsedSequenceRecord {
  header: string;
  sequence: string;
}

export interface ParsedVcfVariant {
  chrom: string;
  pos: number;
  id: string;
  ref: string;
  alt: string;
  qual: string;
  filter: string;
  info: string;
}

export interface SequenceFeatures {
  refSeq: string;
  mutSeq: string;
  length: number;
  gcContentRef: number;
  gcContentMut: number;
  gcDelta: number;
  cpgTransition: boolean;
  refCodon: string;
  mutCodon: string;
  refAminoAcid: string;
  mutAminoAcid: string;
  consequence: 'Synonymous' | 'Missense' | 'Nonsense (Stop-Gain)' | 'Frameshift' | 'In-Frame Indel' | 'Non-Coding / Regulatory';
  blosumRadicality: number;
  kmerTokensRef: string[];
  kmerTokensMut: string[];
}

const VALID_DNA_REGEX = /^[ACGTN]+$/;

export const CODON_TABLE: Record<string, string> = {
  TTT: 'Phe', TTC: 'Phe', TTA: 'Leu', TTG: 'Leu',
  CTT: 'Leu', CTC: 'Leu', CTA: 'Leu', CTG: 'Leu',
  ATT: 'Ile', ATC: 'Ile', ATA: 'Ile', ATG: 'Met',
  GTT: 'Val', GTC: 'Val', GTA: 'Val', GTG: 'Val',
  TCT: 'Ser', TCC: 'Ser', TCA: 'Ser', TCG: 'Ser',
  CCT: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  ACT: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  GCT: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  TAT: 'Tyr', TAC: 'Tyr', TAA: 'Stop', TAG: 'Stop',
  CAT: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  AAT: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  GAT: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  TGT: 'Cys', TGC: 'Cys', TGA: 'Stop', TGG: 'Trp',
  CGT: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg',
  AGT: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg',
  GGT: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

// Physicochemical grouping (hydropathy + charge + volume index) for biochemical substitution distance
const AA_PHYSICO: Record<string, { hydro: number; charge: number; mass: number }> = {
  Ala: { hydro: 1.8, charge: 0, mass: 89 },
  Arg: { hydro: -4.5, charge: 1, mass: 174 },
  Asn: { hydro: -3.5, charge: 0, mass: 132 },
  Asp: { hydro: -3.5, charge: -1, mass: 133 },
  Cys: { hydro: 2.5, charge: 0, mass: 121 },
  Gln: { hydro: -3.5, charge: 0, mass: 146 },
  Glu: { hydro: -3.5, charge: -1, mass: 147 },
  Gly: { hydro: -0.4, charge: 0, mass: 75 },
  His: { hydro: -3.2, charge: 0.5, mass: 155 },
  Ile: { hydro: 4.5, charge: 0, mass: 131 },
  Leu: { hydro: 3.8, charge: 0, mass: 131 },
  Lys: { hydro: -3.9, charge: 1, mass: 146 },
  Met: { hydro: 1.9, charge: 0, mass: 149 },
  Phe: { hydro: 2.8, charge: 0, mass: 165 },
  Pro: { hydro: -1.6, charge: 0, mass: 115 },
  Ser: { hydro: -0.8, charge: 0, mass: 105 },
  Thr: { hydro: -0.7, charge: 0, mass: 119 },
  Trp: { hydro: -0.9, charge: 0, mass: 204 },
  Tyr: { hydro: -1.3, charge: 0, mass: 181 },
  Val: { hydro: 4.2, charge: 0, mass: 117 },
  Stop: { hydro: -5.0, charge: 0, mass: 0 },
};

export function sanitizeDnaSequence(raw: string): string {
  return raw
    .replace(/^>.*$/gm, '')
    .replace(/[\s\r\n0-9]/g, '')
    .toUpperCase();
}

export function validateDnaSequence(seq: string, label = 'DNA sequence'): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = sanitizeDnaSequence(seq);
  if (!cleaned || cleaned.length < 9) {
    return {
      valid: false,
      cleaned,
      error: `${label} must contain at least 9 valid nucleotides (A, C, G, T, N).`,
    };
  }
  if (cleaned.length > 50000) {
    return {
      valid: false,
      cleaned,
      error: `${label} exceeds the 50,000 bp input limit.`,
    };
  }
  if (!VALID_DNA_REGEX.test(cleaned)) {
    const invalidMatch = cleaned.match(/[^ACGTN]/);
    return {
      valid: false,
      cleaned,
      error: `${label} contains invalid nucleotide character '${invalidMatch?.[0] ?? '?'}'. Only A, C, G, T, and N are permitted.`,
    };
  }
  return { valid: true, cleaned };
}

export function parseFasta(content: string): ParsedSequenceRecord[] {
  const lines = content.split(/\r?\n/);
  const records: ParsedSequenceRecord[] = [];
  let currentHeader = '';
  let currentSeq: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>')) {
      if (currentSeq.length > 0) {
        records.push({
          header: currentHeader || 'Unnamed Sequence',
          sequence: sanitizeDnaSequence(currentSeq.join('')),
        });
      }
      currentHeader = trimmed.slice(1).trim();
      currentSeq = [];
    } else {
      currentSeq.push(trimmed);
    }
  }

  if (currentSeq.length > 0) {
    records.push({
      header: currentHeader || 'Uploaded FASTA Sequence',
      sequence: sanitizeDnaSequence(currentSeq.join('')),
    });
  }

  if (records.length === 0) {
    throw new Error('No valid FASTA sequence records found. Ensure the file starts with a ">" header line and contains A/C/G/T nucleotides.');
  }

  for (const rec of records) {
    const validation = validateDnaSequence(rec.sequence, `FASTA record (${rec.header})`);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    rec.sequence = validation.cleaned;
  }

  return records;
}

export function parseVcf(content: string): ParsedVcfVariant[] {
  const lines = content.split(/\r?\n/);
  const variants: ParsedVcfVariant[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const cols = trimmed.split(/\t|\s+/);
    if (cols.length < 5) {
      throw new Error(`Invalid VCF row: "${trimmed.slice(0, 60)}". Expected at least 5 tab/space-separated columns (CHROM POS ID REF ALT).`);
    }
    const pos = Number.parseInt(cols[1], 10);
    if (!Number.isFinite(pos) || pos < 1) {
      throw new Error(`Invalid VCF position "${cols[1]}" in variant row.`);
    }
    const ref = cols[3].toUpperCase();
    const alt = cols[4].toUpperCase().split(',')[0];
    if (!VALID_DNA_REGEX.test(ref) || !VALID_DNA_REGEX.test(alt)) {
      throw new Error(`Invalid VCF alleles REF=${ref}, ALT=${alt}. Only A/C/G/T/N alleles are supported.`);
    }
    variants.push({
      chrom: cols[0],
      pos,
      id: cols[2] || '.',
      ref,
      alt,
      qual: cols[5] || '.',
      filter: cols[6] || '.',
      info: cols[7] || '',
    });
  }

  if (variants.length === 0) {
    throw new Error('No variant records found in the uploaded VCF file.');
  }

  return variants;
}

export function tokenizeKmers(sequence: string, k = 3, maxTokens = 48): string[] {
  const tokens: string[] = ['<CLS>'];
  for (let i = 0; i <= sequence.length - k && tokens.length < maxTokens - 1; i++) {
    tokens.push(sequence.slice(i, i + k));
  }
  tokens.push('<EOS>');
  return tokens;
}

export function extractWindowAroundPosition(sequence: string, position1Based: number, radius = 24): { window: string; localIndex: number } {
  const idx = Math.max(0, Math.min(sequence.length - 1, position1Based - 1));
  const start = Math.max(0, idx - radius);
  const end = Math.min(sequence.length, idx + radius + 1);
  return {
    window: sequence.slice(start, end),
    localIndex: idx - start,
  };
}

export function computeGcContent(seq: string): number {
  if (!seq.length) return 0;
  let gc = 0;
  for (const ch of seq) {
    if (ch === 'G' || ch === 'C') gc++;
  }
  return gc / seq.length;
}

export function applyMutationToSequence(refSeq: string, position1Based: number, refAllele: string, altAllele: string): string {
  const idx = Math.max(0, Math.min(refSeq.length - 1, position1Based - 1));
  const cleanRef = refAllele.toUpperCase();
  const cleanAlt = altAllele.toUpperCase();
  if (cleanAlt === '-' || cleanAlt === 'DEL') {
    return refSeq.slice(0, idx) + refSeq.slice(idx + cleanRef.length);
  }
  return refSeq.slice(0, idx) + cleanAlt + refSeq.slice(idx + cleanRef.length);
}

export function extractSequenceFeatures(
  refSeq: string,
  mutSeq: string,
  position1Based: number,
  refNuc: string,
  altNuc: string,
  mutationType: string,
): SequenceFeatures {
  const { window: refWin, localIndex } = extractWindowAroundPosition(refSeq, position1Based, 21);
  const { window: mutWin } = extractWindowAroundPosition(mutSeq, position1Based, 21);

  const gcContentRef = computeGcContent(refSeq);
  const gcContentMut = computeGcContent(mutSeq);

  const pos0 = Math.max(0, Math.min(refSeq.length - 1, position1Based - 1));
  const nextBase = refSeq[pos0 + 1] ?? '';
  const prevBase = refSeq[pos0 - 1] ?? '';
  const cpgTransition =
    (refNuc === 'C' && altNuc === 'T' && nextBase === 'G') ||
    (refNuc === 'G' && altNuc === 'A' && prevBase === 'C');

  const frameStart = pos0 - (pos0 % 3);
  const refCodon = refSeq.slice(frameStart, frameStart + 3).padEnd(3, 'N');
  const mutCodon = mutSeq.slice(frameStart, frameStart + 3).padEnd(3, 'N');

  const refAminoAcid = CODON_TABLE[refCodon] ?? 'Unk';
  const mutAminoAcid = CODON_TABLE[mutCodon] ?? 'Unk';

  const lenDiff = Math.abs(refNuc.length - altNuc.length);
  let consequence: SequenceFeatures['consequence'] = 'Missense';
  const mtLower = mutationType.toLowerCase();

  if (mtLower.includes('non-coding') || mtLower.includes('regulatory') || mtLower.includes('intron')) {
    consequence = 'Non-Coding / Regulatory';
  } else if (mtLower.includes('frameshift') || (lenDiff > 0 && lenDiff % 3 !== 0)) {
    consequence = 'Frameshift';
  } else if (lenDiff > 0 && lenDiff % 3 === 0) {
    consequence = 'In-Frame Indel';
  } else if (mutAminoAcid === 'Stop' && refAminoAcid !== 'Stop') {
    consequence = 'Nonsense (Stop-Gain)';
  } else if (refAminoAcid === mutAminoAcid && refAminoAcid !== 'Unk') {
    consequence = 'Synonymous';
  } else {
    consequence = 'Missense';
  }

  let blosumRadicality = 0.35;
  if (consequence === 'Synonymous') {
    blosumRadicality = 0.05;
  } else if (consequence === 'Nonsense (Stop-Gain)' || consequence === 'Frameshift') {
    blosumRadicality = 0.96;
  } else if (consequence === 'In-Frame Indel') {
    blosumRadicality = 0.68;
  } else if (AA_PHYSICO[refAminoAcid] && AA_PHYSICO[mutAminoAcid]) {
    const a = AA_PHYSICO[refAminoAcid];
    const b = AA_PHYSICO[mutAminoAcid];
    const hydroDiff = Math.abs(a.hydro - b.hydro) / 9.5;
    const chargeDiff = Math.abs(a.charge - b.charge) / 2.0;
    const massDiff = Math.abs(a.mass - b.mass) / 130.0;
    blosumRadicality = Math.min(0.95, Math.max(0.12, 0.45 * hydroDiff + 0.35 * chargeDiff + 0.2 * massDiff));
  }

  // Ensure localIndex isn't unused
  void localIndex;

  return {
    refSeq,
    mutSeq,
    length: refSeq.length,
    gcContentRef,
    gcContentMut,
    gcDelta: gcContentMut - gcContentRef,
    cpgTransition,
    refCodon,
    mutCodon,
    refAminoAcid,
    mutAminoAcid,
    consequence,
    blosumRadicality,
    kmerTokensRef: tokenizeKmers(refWin),
    kmerTokensMut: tokenizeKmers(mutWin),
  };
}
