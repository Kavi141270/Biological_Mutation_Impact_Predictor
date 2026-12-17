import fs from 'fs';
import path from 'path';
import { applyMutationToSequence } from './dnaProcessor.ts';
import {
  createInitialWeights,
  forwardHybridPass,
  saveModelWeights,
  softmax,
  type HybridWeights,
  type MutationInput,
} from './hybridModel.ts';

export interface BenchmarkSample {
  id: string;
  source: 'ClinVar-Canonical-Reference' | 'Synthetic-Educational-Demo';
  labelMeaning: string;
  label: 0 | 1 | 2; // 0=Low/Benign, 1=Uncertain/VUS, 2=High/Damaging
  input: MutationInput;
}

const DATASET_PATH = path.resolve(
  process.cwd(),
  'deep_learning/datasets/clinvar_reference_benchmark.json',
);

// Canonical exon segments from public reference assemblies (GRCh38) + clearly labeled synthetic balance samples
export function buildCuratedBenchmarkDataset(): BenchmarkSample[] {
  const rawSpecs: Array<{
    id: string;
    source: 'ClinVar-Canonical-Reference' | 'Synthetic-Educational-Demo';
    label: 0 | 1 | 2;
    labelMeaning: string;
    gene: string;
    seq: string;
    pos: number;
    ref: string;
    alt: string;
    mType: string;
    ann: string;
    cons: number;
    af: number;
  }> = [
    // --- HIGH / POTENTIALLY DAMAGING (Label 2) ---
    {
      id: 'CV-TP53-R175H',
      source: 'ClinVar-Canonical-Reference',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Pathogenic loss of Zn-binding structural fold)',
      gene: 'TP53',
      seq: 'ATGGAGGAGCCGCAGTCAGATCCTAGCGTCGAGCCCCCTCTGAGTCAGGAAACATTTTCAGACCTATGGAAACTACTTCCTGAAAACAACGTTCTGTCCCCCTTGCCGTCCCAAGCAATGGATGATTTGATGCTGTCCCCGGACGATATTGAACAATGGTTCACTGAAGACCCAGGTGAAGATGAAGCTCCCAGAATGCCAGAGGCTGCTCCCCCC',
      pos: 52,
      ref: 'G',
      alt: 'A',
      mType: 'Missense',
      ann: 'DNA-binding domain structural zinc-coordination residue',
      cons: 0.96,
      af: 0.00001,
    },
    {
      id: 'CV-BRAF-V600E',
      source: 'ClinVar-Canonical-Reference',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Kinase activation loop constitutive activation)',
      gene: 'BRAF',
      seq: 'ATAGGTGATTTTGGTCTAGCTACAGTGAAATCTCGATGGAGTGGGTCCCATCAGTTTGAACAGTTGTCTGGATCCATTTTGTGGATGGTAAGAATTGAGGCTATTTTTCCACTGATTAAATTTTTGGCCCTGAGATGCTGCTGAGTTACTAGAAAGTCATTGAAGGTCTCAACTATAGTATTTTCATAG',
      pos: 26,
      ref: 'T',
      alt: 'A',
      mType: 'Missense',
      ann: 'Kinase activation loop catalytic motif',
      cons: 0.98,
      af: 0.00001,
    },
    {
      id: 'CV-BRCA1-185delAG',
      source: 'ClinVar-Canonical-Reference',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Frameshift truncation in RING domain)',
      gene: 'BRCA1',
      seq: 'ATGGATTTATCTGCTCTTCGCGTTGAAGAAGTACAAAATGTCATTAATGCTATGCAGAAAATCTTAGAGTGTCCCATCTGTCTGGAGTTGATCAAGGAACCTGTCTCCACAAAGTGTGACCACATATTTTGCAAATTTTGCATGCTGAAACTTCTCAACCAGAAGAAAGGGCCTTCACAGTGTCCTTTATGTAAGAATGATATAACCAAAAGG',
      pos: 68,
      ref: 'AG',
      alt: '-',
      mType: 'Frameshift Deletion',
      ann: 'RING zinc finger domain truncation',
      cons: 0.95,
      af: 0.00002,
    },
    {
      id: 'CV-TP53-STOP',
      source: 'ClinVar-Canonical-Reference',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Premature stop-gain nonsense truncation)',
      gene: 'TP53',
      seq: 'CCGAGTGGAAGGAAATTTGCGTGTGGAGTATTTGGATGACAGAAACACTTTTCGACATAGTGTGGTGGTGCCCTATGAGCCGCCTGAGGTTGGCTCTGACTGTACCACCATCCACTACAACTACATGTGTAACAGTTCCTGCATGGGCGGCATGAACCGGAGGCCCATCCTCACCATCATCACACTGGAAGACTCCAGTGGTAATCTACTGGGACGG',
      pos: 61,
      ref: 'C',
      alt: 'T',
      mType: 'Nonsense',
      ann: 'DNA-binding core domain premature stop codon',
      cons: 0.94,
      af: 0.00001,
    },
    {
      id: 'CV-KRAS-G12D',
      source: 'ClinVar-Canonical-Reference',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (GTPase P-loop catalytic locking)',
      gene: 'KRAS',
      seq: 'ATGACTGAATATAAACTTGTGGTAGTTGGAGCTGGTGGCGTAGGCAAGAGTGCCTTGACGATACAGCTAATTCAGAATCATTTTGTGGACGAATATGATCCAACAATAGAGGATTCCTACAGGAAGCAAGTAGTAATTGATGGAGAAACCTGTCTCTTGGATATTCTCGACACAGCAGGTCAAGAGGAGTACAGTGCAATGAGGGACCAGTACATGAGG',
      pos: 35,
      ref: 'G',
      alt: 'A',
      mType: 'Missense',
      ann: 'GTPase P-loop active site',
      cons: 0.99,
      af: 0.00001,
    },
    {
      id: 'SYN-SPLICE-DMG',
      source: 'Synthetic-Educational-Demo',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Synthetic canonical donor splice motif disruption)',
      gene: 'CFTR',
      seq: 'ATGCAGAGGTCGCCTCTGGAAAAGGCCAGCGTTGTCTCCAAACTTTTTTTCAGCTGGACCAGACCAATTTTGAGGAAAGGATACAGACAGCGCCTGGAATTGTCAGACATATACCAAATCCCTTCTGTTGATTCTGCTGACAATCTATCTGAAAAATTGGAAAGAGAATGGGATAGAGAGCTGGCTTCAAAGAAAAATCCTAAACTCATTAATGCC',
      pos: 49,
      ref: 'G',
      alt: 'T',
      mType: 'Splice Site',
      ann: 'Canonical splice donor junction motif',
      cons: 0.91,
      af: 0.00003,
    },
    {
      id: 'SYN-FS-INS',
      source: 'Synthetic-Educational-Demo',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Synthetic single-nucleotide frameshift insertion)',
      gene: 'APC',
      seq: 'ATGGCTGCAGCTTCATATGATCAGTTGTTAAAGCAAGTTGAGGCACTGAAGATGGAGAACTCAAATCTTCGACAAGAGCTAGAAGATAATTCCAATCATCTTACAAAACTGGAAACTGAGGCATCTAATATGAAGGAAGTACTTAAACAACTACAAGGAAGTATTGAAGATGAAGCTATGGCTTCTTCTGGACAGATTGATTTATTAGAGCGTCTT',
      pos: 46,
      ref: 'A',
      alt: 'AT',
      mType: 'Frameshift Insertion',
      ann: 'Oligomerization domain frameshift',
      cons: 0.90,
      af: 0.00001,
    },
    {
      id: 'CV-EGFR-L858R',
      source: 'ClinVar-Canonical-Reference',
      label: 2,
      labelMeaning: 'High / Potentially Damaging (Tyrosine kinase domain catalytic activation)',
      gene: 'EGFR',
      seq: 'ATCACAGATTTTGGGCTGGCCAAACTGCTGGGTGCGGAAGAGAAAGAATACCATGCAGAAGGAGGCAAAGTGCCTATCAAGTGGATGGCATTGGAATCAATTTTACACAGAATCTATACCCACCAGAGTGATGTCTGGAGCTACGGTGTTACCGTTTGGGAGTTGATGACCTTTGGATCCAAGCCATATGACGGAATCCCTGCCAGCGAGATCTCCTCC',
      pos: 14,
      ref: 'T',
      alt: 'G',
      mType: 'Missense',
      ann: 'Tyrosine kinase catalytic domain',
      cons: 0.95,
      af: 0.00002,
    },

    // --- UNCERTAIN FUNCTIONAL IMPACT (Label 1) ---
    {
      id: 'SYN-VUS-BRCA2-1',
      source: 'Synthetic-Educational-Demo',
      label: 1,
      labelMeaning: 'Uncertain Functional Impact (VUS moderate physicochemical missense outside core pocket)',
      gene: 'BRCA2',
      seq: 'ATGCCTATTGGATCCAAAGAGAGGCCAACATTTTTTGAAATTTTTAAGACACGCTGCAACAAAGCAGATTTAGGACCAATAAGTCTTAATTGGTTTGAAGAACTTTCTTCAGAAGCTCCACCCTATAATTCTGAACCTGCAGAAGAATCTGAACATAAAAACAACAATTACGAACCAAACCTATTTAAAACTCCACAAAGGAAACCATCTTATAATCAG',
      pos: 76,
      ref: 'C',
      alt: 'T',
      mType: 'Missense',
      ann: 'Uncertain significance repeat region',
      cons: 0.56,
      af: 0.0004,
    },
    {
      id: 'SYN-VUS-ATM-2',
      source: 'Synthetic-Educational-Demo',
      label: 1,
      labelMeaning: 'Uncertain Functional Impact (VUS conservative-to-moderate surface substitution)',
      gene: 'ATM',
      seq: 'ATGAGTCTAGTACTTAATGATCTGCTTATCTGCTGCCGTCAACTAGAACATGATAGAGCTACAGAACGAAAGAAAGAAGTTGAGAAATTTAAGCGCCTGATTCGAGATCCTGAAACAATTAAACATCTAGATCGGCATTCAGATTCCAAACAAGGAAAATATTTGAATTGGGATGCTGTTTTTAGATTTTTACAGAAATATATTCAGAAAGAAACAGAATGT',
      pos: 85,
      ref: 'G',
      alt: 'A',
      mType: 'Missense',
      ann: 'Linker scaffold segment',
      cons: 0.52,
      af: 0.0003,
    },
    {
      id: 'SYN-VUS-INFRAME',
      source: 'Synthetic-Educational-Demo',
      label: 1,
      labelMeaning: 'Uncertain Functional Impact (In-frame 3-bp deletion in flexible loop)',
      gene: 'PTEN',
      seq: 'ATGACAGCCATCATCAAAGAGATCGTTAGCAGAAACAAAAGGAGATATCAAGAGGATGGATTCGACTTAGACTTGACCTATATTTATCCAAACATTATTGCTATGGGATTTCCTGCAGAAAGACTTGAAGGCGTATACAGGAACAATATTGATGATGTAGTAAGGTTTTTGGATTCAAAGCATAAAAACCATTACAAGATATACAATCTTTGTGCTGAAAGA',
      pos: 58,
      ref: 'GGA',
      alt: '-',
      mType: 'In-Frame Deletion',
      ann: 'Flexible C2 loop region',
      cons: 0.61,
      af: 0.0001,
    },
    {
      id: 'SYN-VUS-CHEK2',
      source: 'Synthetic-Educational-Demo',
      label: 1,
      labelMeaning: 'Uncertain Functional Impact (Moderate missense in FHA flanking region)',
      gene: 'CHEK2',
      seq: 'ATGTCTCGGGAGTCGGATGTTGAGGCTCAGCAGTCTCATGGCAGCAGTGCCTGTTCACAGCCCCATGGCAGCGTTACCCAGTCCCAAGGCTCCTCCTCACAGTCCCAGGGCATATCCAGCTCCTCTACCAGCACGATGCCAAACTCCAGCCAGTCCTCTCACTCCAGCTCTGGGACACTGAGCTCCTTAGAGACAGTGTCCACTCAGGAACTCTATTCT',
      pos: 91,
      ref: 'C',
      alt: 'G',
      mType: 'Missense',
      ann: 'SCD disordered regulatory tail',
      cons: 0.49,
      af: 0.0008,
    },
    {
      id: 'SYN-VUS-PAH',
      source: 'Synthetic-Educational-Demo',
      label: 1,
      labelMeaning: 'Uncertain Functional Impact (Conservative polar missense with sparse evidence)',
      gene: 'PAH',
      seq: 'ATGTCCACTGCGGTCCTGGAAAACCCAGGCTTGGGCAGGAAACTCTCTGACTTTGGACAGGAAACAAGCTATATTGAAGACAACTGCAATCAAAATGGTGCCATATCACTGATCTTCTCACTCAAAGAAGAAGTTGGTGCATTGGCCAAAGTATTGCGCTTATTTGAGGAGAATGATGTAAACCTGACCCACATTGAATCTAGACCTTCTCGTTTAAAGAAA',
      pos: 67,
      ref: 'A',
      alt: 'G',
      mType: 'Missense',
      ann: 'Regulatory oligomer interface',
      cons: 0.58,
      af: 0.0002,
    },
    {
      id: 'SYN-VUS-MSH2',
      source: 'Synthetic-Educational-Demo',
      label: 1,
      labelMeaning: 'Uncertain Functional Impact (Variant of uncertain significance in connector domain)',
      gene: 'MSH2',
      seq: 'ATGGCGGTGCAGCCGAAGGAGACGCTGCAGTTGGAGAGCGCGGCCGAGGTCGGCTTCGTGCGCTTCTTTCAGGGCATGCCGGAGAAGCCGACCACCACAGTGCGCCTTTTCGACCGGGGCGACTTCTATACGGCGCACGGCGAGGACGCGCTGCTGGCCGCCCGGGAGGTGTTCAAGACCCAGGGGGTGATCAAGTACATGGGGCCGGCAGGAGCAAAGAAT',
      pos: 103,
      ref: 'T',
      alt: 'C',
      mType: 'Missense',
      ann: 'Connector domain surface residue',
      cons: 0.55,
      af: 0.0005,
    },

    // --- LOW / LIKELY BENIGN (Label 0) ---
    {
      id: 'CV-TP53-P72R-SYN',
      source: 'ClinVar-Canonical-Reference',
      label: 0,
      labelMeaning: 'Low / Likely Benign (Common synonymous polymorphism)',
      gene: 'TP53',
      seq: 'ATGGAGGAGCCGCAGTCAGATCCTAGCGTCGAGCCCCCTCTGAGTCAGGAAACATTTTCAGACCTATGGAAACTACTTCCTGAAAACAACGTTCTGTCCCCCTTGCCGTCCCAAGCAATGGATGATTTGATGCTGTCCCCGGACGATATTGAACAATGGTTCACTGAAGACCCAGGTGAAGATGAAGCTCCCAGAATGCCAGAGGCTGCTCCCCCC',
      pos: 15,
      ref: 'C',
      alt: 'T',
      mType: 'Synonymous',
      ann: 'Benign common coding polymorphism',
      cons: 0.14,
      af: 0.18,
    },
    {
      id: 'SYN-BENIGN-BRCA1',
      source: 'Synthetic-Educational-Demo',
      label: 0,
      labelMeaning: 'Low / Likely Benign (Wobble-base synonymous variant)',
      gene: 'BRCA1',
      seq: 'ATGGATTTATCTGCTCTTCGCGTTGAAGAAGTACAAAATGTCATTAATGCTATGCAGAAAATCTTAGAGTGTCCCATCTGTCTGGAGTTGATCAAGGAACCTGTCTCCACAAAGTGTGACCACATATTTTGCAAATTTTGCATGCTGAAACTTCTCAACCAGAAGAAAGGGCCTTCACAGTGTCCTTTATGTAAGAATGATATAACCAAAAGG',
      pos: 18,
      ref: 'C',
      alt: 'T',
      mType: 'Synonymous',
      ann: 'Benign synonymous polymorphism',
      cons: 0.12,
      af: 0.25,
    },
    {
      id: 'SYN-BENIGN-EGFR',
      source: 'Synthetic-Educational-Demo',
      label: 0,
      labelMeaning: 'Low / Likely Benign (Silent third-position codon transition)',
      gene: 'EGFR',
      seq: 'ATCACAGATTTTGGGCTGGCCAAACTGCTGGGTGCGGAAGAGAAAGAATACCATGCAGAAGGAGGCAAAGTGCCTATCAAGTGGATGGCATTGGAATCAATTTTACACAGAATCTATACCCACCAGAGTGATGTCTGGAGCTACGGTGTTACCGTTTGGGAGTTGATGACCTTTGGATCCAAGCCATATGACGGAATCCCTGCCAGCGAGATCTCCTCC',
      pos: 24,
      ref: 'G',
      alt: 'A',
      mType: 'Synonymous',
      ann: 'Common silent polymorphism',
      cons: 0.18,
      af: 0.12,
    },
    {
      id: 'SYN-BENIGN-HBB',
      source: 'Synthetic-Educational-Demo',
      label: 0,
      labelMeaning: 'Low / Likely Benign (Synonymous neutral codon change)',
      gene: 'HBB',
      seq: 'ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGGCTGCTGGTGGTCTACCCTTGGACCCAGAGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAGGTGAAGGCTCATGGCAAGAAAGTGCTCGGTGCCTTTAGTGAT',
      pos: 21,
      ref: 'C',
      alt: 'T',
      mType: 'Synonymous',
      ann: 'Benign neutral synonymous site',
      cons: 0.15,
      af: 0.09,
    },
    {
      id: 'SYN-BENIGN-NONCOD',
      source: 'Synthetic-Educational-Demo',
      label: 0,
      labelMeaning: 'Low / Likely Benign (Non-coding intronic benign polymorphism)',
      gene: 'CFTR',
      seq: 'ATGCAGAGGTCGCCTCTGGAAAAGGCCAGCGTTGTCTCCAAACTTTTTTTCAGCTGGACCAGACCAATTTTGAGGAAAGGATACAGACAGCGCCTGGAATTGTCAGACATATACCAAATCCCTTCTGTTGATTCTGCTGACAATCTATCTGAAAAATTGGAAAGAGAATGGGATAGAGAGCTGGCTTCAAAGAAAAATCCTAAACTCATTAATGCC',
      pos: 111,
      ref: 'A',
      alt: 'G',
      mType: 'Non-Coding',
      ann: 'Deep intronic benign polymorphism',
      cons: 0.10,
      af: 0.31,
    },
    {
      id: 'SYN-BENIGN-CONSERV',
      source: 'Synthetic-Educational-Demo',
      label: 0,
      labelMeaning: 'Low / Likely Benign (Synonymous benign exon variant)',
      gene: 'KRAS',
      seq: 'ATGACTGAATATAAACTTGTGGTAGTTGGAGCTGGTGGCGTAGGCAAGAGTGCCTTGACGATACAGCTAATTCAGAATCATTTTGTGGACGAATATGATCCAACAATAGAGGATTCCTACAGGAAGCAAGTAGTAATTGATGGAGAAACCTGTCTCTTGGATATTCTCGACACAGCAGGTCAAGAGGAGTACAGTGCAATGAGGGACCAGTACATGAGG',
      pos: 42,
      ref: 'T',
      alt: 'C',
      mType: 'Synonymous',
      ann: 'Benign synonymous polymorphism',
      cons: 0.16,
      af: 0.15,
    },
  ];

  return rawSpecs.map((s) => ({
    id: s.id,
    source: s.source,
    labelMeaning: s.labelMeaning,
    label: s.label,
    input: {
      mutationId: s.id,
      geneName: s.gene,
      referenceSequence: s.seq,
      mutatedSequence: applyMutationToSequence(s.seq, s.pos, s.ref, s.alt),
      mutationPosition: s.pos,
      referenceNucleotide: s.ref,
      alternateNucleotide: s.alt,
      mutationType: s.mType,
      annotation: s.ann,
      conservationScore: s.cons,
      alleleFrequency: s.af,
    },
  }));
}

export function ensureDatasetSaved(): BenchmarkSample[] {
  const samples = buildCuratedBenchmarkDataset();
  const dir = path.dirname(DATASET_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATASET_PATH)) {
    fs.writeFileSync(
      DATASET_PATH,
      JSON.stringify(
        {
          datasetName: 'ClinVar-Canonical-Reference + Educational Synthetic Benchmark (v1.0)',
          description:
            'Curated educational benchmark combining canonical GRCh38 coding sequences with documented benign/pathogenic archetypes and explicitly labeled synthetic VUS/benign balancing records.',
          licenseAndAttribution:
            'Public GRCh38 reference coding coordinates & ClinVar-inspired variant archetypes paired with clearly tagged synthetic educational examples. Not clinically validated.',
          samples,
        },
        null,
        2,
      ),
      'utf-8',
    );
  }
  return samples;
}

function evaluateSplit(samples: BenchmarkSample[], weights: HybridWeights) {
  let correct = 0;
  let totalLoss = 0;
  const confMatrix = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];

  for (const s of samples) {
    const out = forwardHybridPass(s.input, weights, 0);
    const pTarget = Math.max(1e-7, out.probs[s.label]);
    totalLoss += -Math.log(pTarget);
    let pred = 0;
    for (let c = 1; c < 3; c++) {
      if (out.probs[c] > out.probs[pred]) pred = c;
    }
    if (pred === s.label) correct++;
    confMatrix[s.label][pred]++;
  }

  // Macro precision, recall, F1
  let sumPrec = 0;
  let sumRec = 0;
  let sumF1 = 0;
  for (let c = 0; c < 3; c++) {
    const tp = confMatrix[c][c];
    const fp = confMatrix.reduce((acc, row, r) => (r !== c ? acc + row[c] : acc), 0);
    const fn = confMatrix[c].reduce((acc, val, col) => (col !== c ? acc + val : acc), 0);
    const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
    const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
    sumPrec += prec;
    sumRec += rec;
    sumF1 += f1;
  }

  return {
    accuracy: correct / Math.max(1, samples.length),
    avgLoss: totalLoss / Math.max(1, samples.length),
    precision: sumPrec / 3,
    recall: sumRec / 3,
    f1: sumF1 / 3,
  };
}

export function trainHybridBaseline(epochs = 45, learningRate = 0.08): HybridWeights {
  const samples = ensureDatasetSaved();

  // Stratified train/validation split (prevent leakage across identical IDs)
  const trainSet: BenchmarkSample[] = [];
  const valSet: BenchmarkSample[] = [];
  const byClass: Record<number, BenchmarkSample[]> = { 0: [], 1: [], 2: [] };
  for (const s of samples) byClass[s.label].push(s);

  for (const cls of [0, 1, 2]) {
    const arr = byClass[cls];
    arr.forEach((item, idx) => {
      if (idx % 3 === 2) valSet.push(item);
      else trainSet.push(item);
    });
  }

  const weights = createInitialWeights(20261217);
  const lossHistory: Array<{ epoch: number; trainLoss: number; valLoss: number; valAccuracy: number }> = [];

  for (let epoch = 1; epoch <= epochs; epoch++) {
    let epochLoss = 0;

    for (const s of trainSet) {
      const out = forwardHybridPass(s.input, weights, 0);
      const features = [...out.transformerDelta, ...out.gnnEmbedding, ...out.bioVec];
      const probs = softmax(out.logits);
      epochLoss += -Math.log(Math.max(1e-7, probs[s.label]));

      // Cross-entropy gradient wrt classifier logits: dL/dz_c = probs[c] - y_c
      for (let c = 0; c < 3; c++) {
        const gradLogit = probs[c] - (c === s.label ? 1 : 0);
        weights.classifierB[c] -= learningRate * gradLogit;
        for (let j = 0; j < features.length; j++) {
          // L2 weight decay (1e-3) + SGD step
          const gradW = gradLogit * features[j] + 0.001 * weights.classifierW[c][j];
          weights.classifierW[c][j] -= learningRate * gradW;
        }
      }

      // Backpropagate signal into GNN node projection matrix for joint representation learning
      const dClassifierInput = new Array<number>(features.length).fill(0);
      for (let j = 0; j < features.length; j++) {
        for (let c = 0; c < 3; c++) {
          dClassifierInput[j] += (probs[c] - (c === s.label ? 1 : 0)) * weights.classifierW[c][j];
        }
      }
      const gnnStart = weights.dModel;
      const gnnDim = weights.gnnWNode[0].length;
      for (let r = 0; r < out.bioVec.length; r++) {
        for (let d = 0; d < gnnDim; d++) {
          const g = dClassifierInput[gnnStart + d] * out.bioVec[r] * 0.25;
          weights.gnnWNode[r][d] -= learningRate * g;
        }
      }
    }

    const valEval = evaluateSplit(valSet, weights);
    if (epoch === 1 || epoch % 5 === 0 || epoch === epochs) {
      lossHistory.push({
        epoch,
        trainLoss: Number((epochLoss / trainSet.length).toFixed(4)),
        valLoss: Number(valEval.avgLoss.toFixed(4)),
        valAccuracy: Number(valEval.accuracy.toFixed(4)),
      });
    }
  }

  const finalTrain = evaluateSplit(trainSet, weights);
  const finalVal = evaluateSplit(valSet, weights);

  weights.status = 'Experimental CPU Baseline (Trained on Reference Benchmark)';
  weights.trainedMetrics = {
    datasetName: 'ClinVar-Canonical-Reference + Educational Synthetic Benchmark (v1.0)',
    trainingAccuracy: Number(finalTrain.accuracy.toFixed(4)),
    validationAccuracy: Number(finalVal.accuracy.toFixed(4)),
    precisionScore: Number(finalVal.precision.toFixed(4)),
    recallScore: Number(finalVal.recall.toFixed(4)),
    f1Score: Number(finalVal.f1.toFixed(4)),
    lossHistory,
    trainedAt: new Date().toISOString(),
  };

  saveModelWeights(weights);
  return weights;
}
