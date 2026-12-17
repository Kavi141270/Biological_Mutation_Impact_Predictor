import assert from 'node:assert/strict';
import {
  applyMutationToSequence,
  parseFasta,
  parseVcf,
  validateDnaSequence,
} from '../src/ml/dnaProcessor.ts';
import {
  predictMultipleMutations,
  predictSingleMutation,
} from '../src/ml/hybridModel.ts';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from '../src/lib/jwt.ts';
import { generatePredictionPdfBuffer } from '../src/services/pdfReport.ts';

async function runTests() {
  console.log('1. Testing DNA sequence validation...');
  const valid = validateDnaSequence('ATGGAGGAGCCGCAGTCAGATCCT');
  assert.equal(valid.valid, true);
  const invalid = validateDnaSequence('ATGGXZZZ123');
  assert.equal(invalid.valid, false);

  console.log('2. Testing FASTA & VCF parsing...');
  const fasta = parseFasta('>TP53_EXON5\nATGGAGGAGCCGCAGTCAGATCCT\nAGCGTCGAGCCCCCTCTGAG');
  assert.equal(fasta.length, 1);
  assert.equal(fasta[0].header, 'TP53_EXON5');

  const vcf = parseVcf('##fileformat=VCFv4.2\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\nTP53\t52\trs28934578\tG\tA\t100\tPASS\t.');
  assert.equal(vcf.length, 1);
  assert.equal(vcf[0].ref, 'G');
  assert.equal(vcf[0].alt, 'A');

  console.log('3. Testing password hashing & JWT verification...');
  const pwHash = hashPassword('ResearchPass2026!');
  assert.equal(verifyPassword('ResearchPass2026!', pwHash), true);
  assert.equal(verifyPassword('WrongPass', pwHash), false);

  const token = signJwt({ sub: 1, uid: 'u1', email: 'a@b.com', username: 'ada' });
  const decoded = verifyJwt(token);
  assert.ok(decoded);
  assert.equal(decoded.email, 'a@b.com');

  console.log('4. Testing Hybrid DNA Transformer + GNN single prediction...');
  const refSeq =
    'ATGGAGGAGCCGCAGTCAGATCCTAGCGTCGAGCCCCCTCTGAGTCAGGAAACATTTTCAGACCTATGGAAACTACTTCCTGAAAACAACGTTCTGTCCCCCTTGCCGTCCCAAGCAATGGATGATTTGATGCTGTCCCCGGACGATATTGAACAATGGTTCACTGAAGACCCAGGTGAAGATGAAGCTCCCAGAATGCCAGAGGCTGCTCCCCCC';
  const mutSeq = applyMutationToSequence(refSeq, 52, 'G', 'A');
  const singleOut = predictSingleMutation({
    mutationId: 'TP53_R175H',
    geneName: 'TP53',
    referenceSequence: refSeq,
    mutatedSequence: mutSeq,
    mutationPosition: 52,
    referenceNucleotide: 'G',
    alternateNucleotide: 'A',
    mutationType: 'Missense',
    annotation: 'DNA-binding domain',
  });
  assert.ok(singleOut.confidenceScore > 0 && singleOut.confidenceScore <= 1);
  assert.ok(singleOut.explanation.importantRegions.length > 0);
  assert.ok(singleOut.explanation.featureAttributions.length > 0);

  console.log('5. Testing Multi-Mutation Interaction Graph pipeline...');
  const multiOut = predictMultipleMutations([
    {
      mutationId: 'TP53_R175H',
      geneName: 'TP53',
      referenceSequence: refSeq,
      mutatedSequence: mutSeq,
      mutationPosition: 52,
      referenceNucleotide: 'G',
      alternateNucleotide: 'A',
      mutationType: 'Missense',
    },
    {
      mutationId: 'TP53_R248Q',
      geneName: 'TP53',
      referenceSequence: refSeq,
      mutatedSequence: applyMutationToSequence(refSeq, 61, 'C', 'T'),
      mutationPosition: 61,
      referenceNucleotide: 'C',
      alternateNucleotide: 'T',
      mutationType: 'Missense',
    },
  ]);
  assert.equal(multiOut.graphNodes.length, 2);
  assert.equal(multiOut.interactions.length, 1);
  assert.equal(multiOut.interactions[0].evidenceType, 'Experimentally Documented');

  console.log('6. Testing PDF report generation...');
  const pdfBuf = await generatePredictionPdfBuffer({
    predictionId: 42,
    geneName: 'TP53',
    referenceSequence: refSeq,
    mutatedSequence: mutSeq,
    predictedClass: singleOut.predictedClass,
    confidenceScore: singleOut.confidenceScore,
    uncertaintyScore: singleOut.uncertaintyScore,
    modelVersion: singleOut.modelVersion,
    createdAt: new Date(),
    isMultiMutation: false,
    mutations: [
      {
        mutationIdLabel: 'TP53_R175H',
        mutationPosition: 52,
        referenceNucleotide: 'G',
        alternateNucleotide: 'A',
        mutationType: 'Missense',
        annotation: 'DNA-binding domain',
      },
    ],
    interactions: [],
    explanation: singleOut.explanation,
  });
  assert.ok(pdfBuf.byteLength > 1000);
  assert.equal(pdfBuf.subarray(0, 4).toString('utf-8'), '%PDF');

  console.log('ALL PIPELINE TESTS PASSED.');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
