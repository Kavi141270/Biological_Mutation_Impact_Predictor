import PDFDocument from 'pdfkit';
import type { ModelExplanation } from '../ml/hybridModel.ts';

export interface ReportPayload {
  predictionId: number;
  geneName: string;
  referenceSequence: string;
  mutatedSequence: string;
  predictedClass: string;
  confidenceScore: number;
  uncertaintyScore: number;
  modelVersion: string;
  createdAt: Date;
  isMultiMutation: boolean;
  mutations: Array<{
    mutationIdLabel: string | null;
    mutationPosition: number;
    referenceNucleotide: string;
    alternateNucleotide: string;
    mutationType: string;
    annotation: string | null;
  }>;
  interactions: Array<{
    mutationPair: string;
    interactionScore: number;
    interactionResult: string;
    evidenceType: string;
  }>;
  explanation: ModelExplanation;
}

export function generatePredictionPdfBuffer(data: ReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header Band
    doc.rect(0, 0, doc.page.width, 86).fill('#060B16');
    doc
      .fillColor('#06B6D4')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('BIOLOGICAL MUTATION IMPACT PREDICTOR', 48, 24);
    doc
      .fillColor('#F8FAFC')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('Deep Learning Genetic Mutation Analysis Report', 48, 42);

    doc.moveDown(2.5);

    // Analysis Summary Metadata
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12).text(`Analysis #${data.predictionId} — ${data.geneName}`);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9.5)
      .text(`Date: ${new Date(data.createdAt).toISOString()}   |   Model: ${data.modelVersion}   |   Mode: ${data.isMultiMutation ? 'Multi-Mutation Graph Analysis' : 'Single Mutation Analysis'}`);
    doc.moveDown(1);

    // Prediction Outcome Box
    const boxY = doc.y;
    doc.roundedRect(48, boxY, doc.page.width - 96, 74, 6).fillAndStroke('#F1F5F9', '#CBD5E1');
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10).text('PREDICTED FUNCTIONAL IMPACT', 64, boxY + 12);
    doc.fillColor('#0E7490').font('Helvetica-Bold').fontSize(14).text(data.predictedClass, 64, boxY + 28);
    doc
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(10)
      .text(
        `Confidence: ${(data.confidenceScore * 100).toFixed(1)}%     |     Epistemic Uncertainty: ${(data.uncertaintyScore * 100).toFixed(1)}%`,
        64,
        boxY + 50,
      );
    doc.y = boxY + 88;

    // Class Probability Bars (Vector Chart inside PDF)
    const probs = data.explanation.classProbabilities;
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('Class Probability Distribution');
    doc.moveDown(0.4);
    const barItems = [
      { label: 'Low / Likely Benign', val: probs.lowBenign, color: '#10B981' },
      { label: 'Uncertain Functional Impact', val: probs.uncertain, color: '#F59E0B' },
      { label: 'High / Potentially Damaging', val: probs.highDamaging, color: '#EF4444' },
    ];
    for (const item of barItems) {
      const y = doc.y;
      doc.fillColor('#334155').font('Helvetica').fontSize(9.5).text(item.label, 48, y, { width: 175 });
      doc.rect(230, y + 2, 220, 9).fill('#E2E8F0');
      doc.rect(230, y + 2, Math.max(2, 220 * item.val), 9).fill(item.color);
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text(`${(item.val * 100).toFixed(1)}%`, 460, y);
      doc.moveDown(0.6);
    }
    doc.moveDown(0.6);

    // Mutation Details
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('Mutation Details');
    doc.moveDown(0.3);
    for (const m of data.mutations) {
      doc
        .fillColor('#1E293B')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          `• ID: ${m.mutationIdLabel || 'N/A'} | Pos: ${m.mutationPosition} | ${m.referenceNucleotide} -> ${m.alternateNucleotide} | Type: ${m.mutationType}${m.annotation ? ` | Annotation: ${m.annotation}` : ''}`,
        );
    }
    doc.moveDown(0.8);

    // Sequence Preview
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('Input DNA Sequence Excerpt');
    doc.moveDown(0.3);
    doc
      .fillColor('#334155')
      .font('Courier')
      .fontSize(8)
      .text(`REF (len ${data.referenceSequence.length} bp): ${data.referenceSequence.slice(0, 140)}${data.referenceSequence.length > 140 ? '...' : ''}`);
    doc
      .fillColor('#334155')
      .font('Courier')
      .fontSize(8)
      .text(`MUT (len ${data.mutatedSequence.length} bp): ${data.mutatedSequence.slice(0, 140)}${data.mutatedSequence.length > 140 ? '...' : ''}`);
    doc.moveDown(0.8);

    // AI Explanation
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('AI Model Explanation & Feature Attribution');
    doc.moveDown(0.3);
    doc.fillColor('#334155').font('Helvetica').fontSize(9.5).text(data.explanation.summary);
    doc.moveDown(0.4);
    for (const attr of data.explanation.featureAttributions) {
      doc
        .fillColor('#1E293B')
        .font('Helvetica')
        .fontSize(9)
        .text(`• ${attr.feature}: ${attr.value} (attribution weight: ${attr.contribution >= 0 ? '+' : ''}${attr.contribution.toFixed(3)})`);
    }
    doc.moveDown(0.8);

    // Multi-Mutation Interactions (if present)
    if (data.interactions.length > 0) {
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11).text('Mutation Interaction Graph Edges');
      doc.moveDown(0.3);
      for (const edge of data.interactions) {
        doc
          .fillColor('#1E293B')
          .font('Helvetica')
          .fontSize(9)
          .text(
            `• ${edge.mutationPair} — ${edge.interactionResult} (score ${(edge.interactionScore * 100).toFixed(1)}%, evidence: ${edge.evidenceType})`,
          );
      }
      doc.moveDown(0.8);
    }

    // Disclaimer
    doc.roundedRect(48, doc.y, doc.page.width - 96, 52, 4).fillAndStroke('#FEF2F2', '#FECACA');
    doc
      .fillColor('#991B1B')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('SCIENTIFIC & EDUCATIONAL DISCLAIMER', 58, doc.y + 8);
    doc
      .fillColor('#7F1D1D')
      .font('Helvetica')
      .fontSize(8)
      .text(
        'This is an educational research prototype utilizing an experimental CPU baseline model. It is NOT a clinically validated diagnostic tool and must NOT be used to establish disease risk, clinical significance, or medical decisions.',
        58,
        doc.y + 2,
        { width: doc.page.width - 116 },
      );

    doc.end();
  });
}
