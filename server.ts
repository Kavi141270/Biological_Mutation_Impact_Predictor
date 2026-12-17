import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { and, desc, eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  geneticSequences,
  modelTrainingRecords,
  mutationInteractions,
  mutations,
  predictions,
  users,
} from './src/db/schema.ts';
import { hashPassword, signJwt, verifyPassword } from './src/lib/jwt.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  applyMutationToSequence,
  parseFasta,
  parseVcf,
  validateDnaSequence,
} from './src/ml/dnaProcessor.ts';
import {
  loadModelWeights,
  predictMultipleMutations,
  predictSingleMutation,
  reloadModelWeights,
  type ModelExplanation,
  type MutationInput,
} from './src/ml/hybridModel.ts';
import { ensureDatasetSaved, trainHybridBaseline } from './src/ml/datasetAndTraining.ts';
import { generatePredictionPdfBuffer } from './src/services/pdfReport.ts';

const app = express();
const PORT = 3000;

app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

// CORS headers strictly scoped to configured APP_URL / same-origin in production
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const appUrl = process.env['APP_URL'];
  if (origin && appUrl && origin === appUrl) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// ========================
// AUTHENTICATION ENDPOINTS
// ========================

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body ?? {};
    if (typeof username !== 'string' || username.trim().length < 2) {
      res.status(400).json({ error: 'Username must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const uid = `local_${crypto.randomUUID()}`;
    const passwordHash = hashPassword(password);

    const inserted = await db
      .insert(users)
      .values({
        uid,
        username: cleanUsername,
        email: cleanEmail,
        passwordHash,
      })
      .returning({
        id: users.id,
        uid: users.uid,
        username: users.username,
        email: users.email,
        createdAt: users.createdAt,
      });

    const user = inserted[0];
    const token = signJwt({
      sub: user.id,
      uid: user.uid,
      email: user.email,
      username: user.username,
    });

    res.status(201).json({ token, user });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (rows.length === 0 || !rows[0].passwordHash || !verifyPassword(password, rows[0].passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = rows[0];
    const token = signJwt({
      sub: user.id,
      uid: user.uid,
      email: user.email,
      username: user.username,
    });

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

app.get('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        username: users.username,
        email: users.email,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: rows[0] });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Failed to retrieve user profile.' });
  }
});

// ========================
// MODEL & DATASET ENDPOINTS
// ========================

app.get('/api/model/status', (_req, res) => {
  const weights = loadModelWeights();
  const samples = ensureDatasetSaved();
  res.json({
    modelName: weights.modelName,
    modelVersion: weights.modelVersion,
    status: weights.status,
    isTrained: Boolean(weights.trainedMetrics),
    architecture: {
      transformer: `2-Head/4-Head Multi-Head Self-Attention DNA 3-mer Encoder (d_model=${weights.dModel})`,
      gnn: 'Graph Attention Network (GAT) over Mutation & Domain Context Graph',
      uncertainty: 'Monte Carlo Dropout (T=12 stochastic forward passes)',
    },
    datasetInfo: {
      name: weights.trainedMetrics?.datasetName ?? 'ClinVar-Canonical-Reference + Synthetic Educational Benchmark',
      sampleCount: samples.length,
      clinvarReferenceCount: samples.filter((s) => s.source === 'ClinVar-Canonical-Reference').length,
      syntheticDemoCount: samples.filter((s) => s.source === 'Synthetic-Educational-Demo').length,
    },
    disclaimer:
      'Educational research prototype running an experimental CPU baseline model. Not clinically validated for genetic diagnostics.',
  });
});

app.get('/api/model/metrics', async (_req, res) => {
  try {
    const weights = loadModelWeights();
    let records = await db
      .select()
      .from(modelTrainingRecords)
      .orderBy(desc(modelTrainingRecords.trainedAt))
      .limit(10);

    if (records.length === 0 && weights.trainedMetrics) {
      const m = weights.trainedMetrics;
      const inserted = await db
        .insert(modelTrainingRecords)
        .values({
          modelName: weights.modelName,
          datasetName: m.datasetName,
          trainingAccuracy: m.trainingAccuracy,
          validationAccuracy: m.validationAccuracy,
          f1Score: m.f1Score,
          precisionScore: m.precisionScore,
          recallScore: m.recallScore,
          modelVersion: weights.modelVersion,
          status: weights.status,
          notes: 'Initial stratified CPU baseline training checkpoint.',
        })
        .returning();
      records = inserted;
    }

    res.json({
      records,
      lossHistory: weights.trainedMetrics?.lossHistory ?? [],
      latestMetrics: weights.trainedMetrics ?? null,
    });
  } catch (error) {
    console.error('Model metrics fetch error:', error);
    res.status(500).json({ error: 'Failed to load model training metrics.' });
  }
});

app.post('/api/model/train', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const weights = trainHybridBaseline(50, 0.09);
    reloadModelWeights();
    const m = weights.trainedMetrics!;
    const inserted = await db
      .insert(modelTrainingRecords)
      .values({
        modelName: weights.modelName,
        datasetName: m.datasetName,
        trainingAccuracy: m.trainingAccuracy,
        validationAccuracy: m.validationAccuracy,
        f1Score: m.f1Score,
        precisionScore: m.precisionScore,
        recallScore: m.recallScore,
        modelVersion: weights.modelVersion,
        status: weights.status,
        notes: 'User-triggered experimental baseline training run.',
      })
      .returning();

    res.json({
      record: inserted[0],
      lossHistory: m.lossHistory,
    });
  } catch (error) {
    console.error('Model training error:', error);
    res.status(500).json({ error: 'Failed to execute training pipeline.' });
  }
});

app.get('/api/datasets/examples', (_req, res) => {
  const samples = ensureDatasetSaved();
  res.json({
    examples: samples.slice(0, 8).map((s) => ({
      id: s.id,
      source: s.source,
      labelMeaning: s.labelMeaning,
      input: s.input,
    })),
  });
});

// ========================
// PREDICTION & UPLOAD ENDPOINTS
// ========================

app.post('/api/predict/upload', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { fileName, fileType, content } = req.body ?? {};
    if (typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Uploaded file content is empty.' });
      return;
    }
    if (Buffer.byteLength(content, 'utf-8') > 1_000_000) {
      res.status(413).json({ error: 'File exceeds the 1 MB upload size limit.' });
      return;
    }

    const ext = (fileType || path.extname(String(fileName || '')).replace('.', '')).toLowerCase();
    if (ext === 'fasta' || ext === 'fa' || ext === 'fna' || content.trim().startsWith('>')) {
      const records = parseFasta(content);
      res.json({ format: 'FASTA', records });
      return;
    }
    if (ext === 'vcf' || content.includes('#CHROM') || /^chr[0-9XYM]+/im.test(content)) {
      const variants = parseVcf(content);
      res.json({ format: 'VCF', variants });
      return;
    }

    res.status(400).json({
      error: 'Unsupported file format. Please upload a valid .fasta/.fa/.fna or .vcf file.',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to parse biological sequence file.';
    res.status(400).json({ error: message });
  }
});

function validateMutationInputPayload(body: Record<string, unknown>): { error?: string; input?: MutationInput } {
  const geneName = typeof body['geneName'] === 'string' ? body['geneName'].trim() : '';
  if (!geneName || geneName.length > 40) {
    return { error: 'Gene name is required (max 40 characters).' };
  }

  const refInput = typeof body['referenceSequence'] === 'string' ? body['referenceSequence'] : '';
  const refVal = validateDnaSequence(refInput, 'Reference DNA sequence');
  if (!refVal.valid) {
    return { error: refVal.error };
  }

  const pos = Number(body['mutationPosition']);
  if (!Number.isInteger(pos) || pos < 1 || pos > refVal.cleaned.length) {
    return {
      error: `Mutation position must be an integer between 1 and ${refVal.cleaned.length}.`,
    };
  }

  const refNuc = typeof body['referenceNucleotide'] === 'string' ? body['referenceNucleotide'].trim().toUpperCase() : '';
  const altNuc = typeof body['alternateNucleotide'] === 'string' ? body['alternateNucleotide'].trim().toUpperCase() : '';
  if (!/^[ACGTN]+$/.test(refNuc)) {
    return { error: 'Reference nucleotide must contain valid A/C/G/T/N bases.' };
  }
  if (!/^([ACGTN]+|-)$/.test(altNuc)) {
    return { error: 'Alternate nucleotide must contain valid A/C/G/T/N bases or "-" for deletion.' };
  }

  let mutSeqClean: string;
  const rawMut = typeof body['mutatedSequence'] === 'string' ? body['mutatedSequence'].trim() : '';
  if (rawMut) {
    const mutVal = validateDnaSequence(rawMut, 'Mutated DNA sequence');
    if (!mutVal.valid) {
      return { error: mutVal.error };
    }
    mutSeqClean = mutVal.cleaned;
  } else {
    mutSeqClean = applyMutationToSequence(refVal.cleaned, pos, refNuc, altNuc);
  }

  const mutationType = typeof body['mutationType'] === 'string' && body['mutationType'].trim()
    ? body['mutationType'].trim()
    : 'Missense';

  const consRaw = body['conservationScore'];
  const afRaw = body['alleleFrequency'];

  return {
    input: {
      mutationId: typeof body['mutationId'] === 'string' ? body['mutationId'].trim().slice(0, 64) : undefined,
      geneName,
      referenceSequence: refVal.cleaned,
      mutatedSequence: mutSeqClean,
      mutationPosition: pos,
      referenceNucleotide: refNuc,
      alternateNucleotide: altNuc,
      mutationType,
      annotation: typeof body['annotation'] === 'string' ? body['annotation'].trim().slice(0, 240) : undefined,
      conservationScore:
        consRaw !== undefined && consRaw !== '' && Number.isFinite(Number(consRaw))
          ? Math.max(0, Math.min(1, Number(consRaw)))
          : undefined,
      alleleFrequency:
        afRaw !== undefined && afRaw !== '' && Number.isFinite(Number(afRaw))
          ? Math.max(0, Math.min(1, Number(afRaw)))
          : undefined,
    },
  };
}

app.post('/api/predict/analyze', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const validated = validateMutationInputPayload((req.body ?? {}) as Record<string, unknown>);
    if (validated.error || !validated.input) {
      res.status(400).json({ error: validated.error ?? 'Invalid mutation input.' });
      return;
    }

    const input = validated.input;
    const prediction = predictSingleMutation(input);

    const [seqRow] = await db
      .insert(geneticSequences)
      .values({
        userId,
        geneName: input.geneName,
        referenceSequence: input.referenceSequence,
        mutatedSequence: input.mutatedSequence,
      })
      .returning();

    const [mutRow] = await db
      .insert(mutations)
      .values({
        sequenceId: seqRow.id,
        mutationIdLabel: input.mutationId || null,
        mutationPosition: input.mutationPosition,
        referenceNucleotide: input.referenceNucleotide,
        alternateNucleotide: input.alternateNucleotide,
        mutationType: input.mutationType,
        annotation: input.annotation || null,
      })
      .returning();

    const [predRow] = await db
      .insert(predictions)
      .values({
        userId,
        sequenceId: seqRow.id,
        predictedClass: prediction.predictedClass,
        confidenceScore: prediction.confidenceScore,
        uncertaintyScore: prediction.uncertaintyScore,
        modelVersion: prediction.modelVersion,
        explanation: prediction.explanation,
        isMultiMutation: false,
      })
      .returning();

    res.status(201).json({
      id: predRow.id,
      prediction: predRow,
      sequence: seqRow,
      mutations: [mutRow],
      interactions: [],
      sequenceFeatures: prediction.sequenceFeatures,
      uncertaintyLevel: prediction.uncertaintyLevel,
      modelStatus: prediction.modelStatus,
    });
  } catch (error) {
    console.error('Analyze error:', error);
    res.status(500).json({ error: 'Mutation analysis failed. Please try again.' });
  }
});

app.post('/api/predict/multiple', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const items = req.body?.mutations;
    if (!Array.isArray(items) || items.length < 2 || items.length > 10) {
      res.status(400).json({ error: 'Please provide between 2 and 10 mutations for interaction analysis.' });
      return;
    }

    const validatedInputs: MutationInput[] = [];
    for (let i = 0; i < items.length; i++) {
      const v = validateMutationInputPayload((items[i] ?? {}) as Record<string, unknown>);
      if (v.error || !v.input) {
        res.status(400).json({ error: `Mutation #${i + 1}: ${v.error}` });
        return;
      }
      validatedInputs.push(v.input);
    }

    const multiResult = predictMultipleMutations(validatedInputs);
    const primary = validatedInputs[0];

    const [seqRow] = await db
      .insert(geneticSequences)
      .values({
        userId,
        geneName: Array.from(new Set(validatedInputs.map((m) => m.geneName))).join(' + '),
        referenceSequence: primary.referenceSequence,
        mutatedSequence: primary.mutatedSequence,
      })
      .returning();

    const insertedMutations = await db
      .insert(mutations)
      .values(
        validatedInputs.map((m) => ({
          sequenceId: seqRow.id,
          mutationIdLabel: m.mutationId || null,
          mutationPosition: m.mutationPosition,
          referenceNucleotide: m.referenceNucleotide,
          alternateNucleotide: m.alternateNucleotide,
          mutationType: m.mutationType,
          annotation: m.annotation || null,
        })),
      )
      .returning();

    const enrichedExplanation = {
      ...multiResult.explanation,
      graphNodes: multiResult.graphNodes,
      individualSummaries: multiResult.individualPredictions.map((ip, idx) => ({
        label: ip.mutation.mutationId || `M${idx + 1}`,
        geneName: ip.mutation.geneName,
        position: ip.mutation.mutationPosition,
        change: `${ip.mutation.referenceNucleotide}→${ip.mutation.alternateNucleotide}`,
        mutationType: ip.mutation.mutationType,
        predictedClass: ip.result.predictedClass,
        confidenceScore: ip.result.confidenceScore,
        uncertaintyScore: ip.result.uncertaintyScore,
      })),
    };

    const [predRow] = await db
      .insert(predictions)
      .values({
        userId,
        sequenceId: seqRow.id,
        predictedClass: multiResult.combinedClass,
        confidenceScore: multiResult.combinedConfidence,
        uncertaintyScore: multiResult.combinedUncertainty,
        modelVersion: multiResult.modelVersion,
        explanation: enrichedExplanation,
        isMultiMutation: true,
      })
      .returning();

    const insertedInteractions =
      multiResult.interactions.length > 0
        ? await db
            .insert(mutationInteractions)
            .values(
              multiResult.interactions.map((edge) => ({
                predictionId: predRow.id,
                mutationPair: edge.mutationPair,
                interactionScore: edge.interactionScore,
                interactionResult: `${edge.interactionResult} — ${edge.mechanism}`,
                evidenceType: edge.evidenceType,
              })),
            )
            .returning()
        : [];

    res.status(201).json({
      id: predRow.id,
      prediction: predRow,
      sequence: seqRow,
      mutations: insertedMutations,
      interactions: insertedInteractions,
      multiResult,
    });
  } catch (error) {
    console.error('Multi-mutation analysis error:', error);
    res.status(500).json({ error: 'Multi-mutation interaction analysis failed.' });
  }
});

// ========================
// HISTORY & DASHBOARD STATS
// ========================

app.get('/api/predict/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const search = typeof req.query['search'] === 'string' ? req.query['search'].trim().toLowerCase() : '';
    const impactFilter = typeof req.query['impact'] === 'string' ? req.query['impact'].trim() : 'all';
    const sortBy = typeof req.query['sort'] === 'string' ? req.query['sort'].trim() : 'newest';

    const rows = await db
      .select({
        prediction: predictions,
        sequence: geneticSequences,
      })
      .from(predictions)
      .innerJoin(geneticSequences, eq(predictions.sequenceId, geneticSequences.id))
      .where(eq(predictions.userId, userId))
      .orderBy(desc(predictions.createdAt));

    const enriched = await Promise.all(
      rows.map(async (row) => {
        const muts = await db
          .select()
          .from(mutations)
          .where(eq(mutations.sequenceId, row.sequence.id));
        return {
          id: row.prediction.id,
          geneName: row.sequence.geneName,
          predictedClass: row.prediction.predictedClass,
          confidenceScore: row.prediction.confidenceScore,
          uncertaintyScore: row.prediction.uncertaintyScore,
          modelVersion: row.prediction.modelVersion,
          isMultiMutation: row.prediction.isMultiMutation,
          createdAt: row.prediction.createdAt,
          mutations: muts,
        };
      }),
    );

    let filtered = enriched;
    if (impactFilter !== 'all') {
      filtered = filtered.filter((item) => item.predictedClass === impactFilter);
    }
    if (search) {
      filtered = filtered.filter(
        (item) =>
          item.geneName.toLowerCase().includes(search) ||
          String(item.id).includes(search) ||
          item.mutations.some(
            (m) =>
              (m.mutationIdLabel ?? '').toLowerCase().includes(search) ||
              m.mutationType.toLowerCase().includes(search),
          ),
      );
    }

    if (sortBy === 'oldest') {
      filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    } else if (sortBy === 'confidence_desc') {
      filtered.sort((a, b) => b.confidenceScore - a.confidenceScore);
    } else if (sortBy === 'confidence_asc') {
      filtered.sort((a, b) => a.confidenceScore - b.confidenceScore);
    }

    res.json({ predictions: filtered });
  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({ error: 'Failed to retrieve prediction history.' });
  }
});

app.get('/api/dashboard/stats', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const rows = await db
      .select({
        prediction: predictions,
        sequence: geneticSequences,
      })
      .from(predictions)
      .innerJoin(geneticSequences, eq(predictions.sequenceId, geneticSequences.id))
      .where(eq(predictions.userId, userId))
      .orderBy(desc(predictions.createdAt));

    let highImpact = 0;
    let lowImpact = 0;
    let uncertain = 0;
    let multiMutationCount = 0;
    let confSum = 0;

    const activityMap = new Map<string, { date: string; total: number; high: number; low: number; uncertain: number }>();

    for (const r of rows) {
      const cls = r.prediction.predictedClass;
      if (cls.startsWith('High')) highImpact++;
      else if (cls.startsWith('Low')) lowImpact++;
      else uncertain++;

      if (r.prediction.isMultiMutation) multiMutationCount++;
      confSum += r.prediction.confidenceScore;

      const dayKey = new Date(r.prediction.createdAt).toISOString().slice(0, 10);
      const bucket = activityMap.get(dayKey) ?? { date: dayKey, total: 0, high: 0, low: 0, uncertain: 0 };
      bucket.total++;
      if (cls.startsWith('High')) bucket.high++;
      else if (cls.startsWith('Low')) bucket.low++;
      else bucket.uncertain++;
      activityMap.set(dayKey, bucket);
    }

    const recent = await Promise.all(
      rows.slice(0, 6).map(async (r) => {
        const muts = await db
          .select()
          .from(mutations)
          .where(eq(mutations.sequenceId, r.sequence.id));
        return {
          id: r.prediction.id,
          geneName: r.sequence.geneName,
          predictedClass: r.prediction.predictedClass,
          confidenceScore: r.prediction.confidenceScore,
          uncertaintyScore: r.prediction.uncertaintyScore,
          isMultiMutation: r.prediction.isMultiMutation,
          createdAt: r.prediction.createdAt,
          mutationSummary: muts
            .map((m) => `${m.referenceNucleotide}${m.mutationPosition}${m.alternateNucleotide}`)
            .join(', '),
        };
      }),
    );

    res.json({
      totalPredictions: rows.length,
      highImpact,
      lowImpact,
      uncertain,
      multiMutationCount,
      avgConfidence: rows.length > 0 ? Number((confSum / rows.length).toFixed(4)) : 0,
      impactDistribution: [
        { name: 'Low / Benign', count: lowImpact, fill: '#10B981' },
        { name: 'Uncertain (VUS)', count: uncertain, fill: '#F59E0B' },
        { name: 'High / Damaging', count: highImpact, fill: '#EF4444' },
      ],
      activitySeries: Array.from(activityMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
      recentPredictions: recent,
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
});

app.get('/api/predict/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const id = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: 'Invalid prediction ID.' });
      return;
    }

    const rows = await db
      .select({
        prediction: predictions,
        sequence: geneticSequences,
      })
      .from(predictions)
      .innerJoin(geneticSequences, eq(predictions.sequenceId, geneticSequences.id))
      .where(and(eq(predictions.id, id), eq(predictions.userId, userId)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Prediction not found.' });
      return;
    }

    const muts = await db
      .select()
      .from(mutations)
      .where(eq(mutations.sequenceId, rows[0].sequence.id));

    const interactions = await db
      .select()
      .from(mutationInteractions)
      .where(eq(mutationInteractions.predictionId, id));

    res.json({
      id: rows[0].prediction.id,
      prediction: rows[0].prediction,
      sequence: rows[0].sequence,
      mutations: muts,
      interactions,
    });
  } catch (error) {
    console.error('Get prediction error:', error);
    res.status(500).json({ error: 'Failed to retrieve prediction details.' });
  }
});

app.delete('/api/predict/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const id = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: 'Invalid prediction ID.' });
      return;
    }

    const deleted = await db
      .delete(predictions)
      .where(and(eq(predictions.id, id), eq(predictions.userId, userId)))
      .returning({ id: predictions.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: 'Prediction not found or access denied.' });
      return;
    }

    res.json({ deletedId: deleted[0].id });
  } catch (error) {
    console.error('Delete prediction error:', error);
    res.status(500).json({ error: 'Failed to delete prediction record.' });
  }
});

app.get('/api/reports/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.authUser!.userId;
    const id = Number.parseInt(String(req.params['id']), 10);
    if (!Number.isInteger(id) || id < 1) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }

    const rows = await db
      .select({
        prediction: predictions,
        sequence: geneticSequences,
      })
      .from(predictions)
      .innerJoin(geneticSequences, eq(predictions.sequenceId, geneticSequences.id))
      .where(and(eq(predictions.id, id), eq(predictions.userId, userId)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Prediction not found.' });
      return;
    }

    const muts = await db
      .select()
      .from(mutations)
      .where(eq(mutations.sequenceId, rows[0].sequence.id));

    const interactions = await db
      .select()
      .from(mutationInteractions)
      .where(eq(mutationInteractions.predictionId, id));

    const pdfBuffer = await generatePredictionPdfBuffer({
      predictionId: id,
      geneName: rows[0].sequence.geneName,
      referenceSequence: rows[0].sequence.referenceSequence,
      mutatedSequence: rows[0].sequence.mutatedSequence,
      predictedClass: rows[0].prediction.predictedClass,
      confidenceScore: rows[0].prediction.confidenceScore,
      uncertaintyScore: rows[0].prediction.uncertaintyScore,
      modelVersion: rows[0].prediction.modelVersion,
      createdAt: rows[0].prediction.createdAt,
      isMultiMutation: rows[0].prediction.isMultiMutation,
      mutations: muts,
      interactions,
      explanation: rows[0].prediction.explanation as ModelExplanation,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="mutation_report_${id}_${rows[0].sequence.geneName.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf"`,
    );
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Report PDF generation error:', error);
    res.status(500).json({ error: 'Failed to generate PDF report.' });
  }
});

// ========================
// VITE / STATIC SERVING
// ========================

async function startServer() {
  if (process.env['NODE_ENV'] === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Biological Mutation Impact Predictor running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
