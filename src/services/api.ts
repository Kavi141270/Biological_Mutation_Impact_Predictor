export interface UserProfile {
  id: number;
  uid: string;
  username: string;
  email: string;
  createdAt: string;
}

export interface TokenAttention {
  token: string;
  index: number;
  weight: number;
  isMutationSite: boolean;
}

export interface FeatureAttribution {
  feature: string;
  value: string;
  contribution: number;
}

export interface ModelExplanation {
  summary: string;
  importantRegions: TokenAttention[];
  featureAttributions: FeatureAttribution[];
  transformerDeltaNorm: number;
  gnnActivationScore: number;
  classProbabilities: {
    lowBenign: number;
    uncertain: number;
    highDamaging: number;
  };
  limitations: string[];
  graphNodes?: Array<{
    id: string;
    label: string;
    position: number;
    mutationType: string;
    individualClass: string;
    individualRiskScore: number;
    gnnNodeImportance: number;
  }>;
  individualSummaries?: Array<{
    label: string;
    geneName: string;
    position: number;
    change: string;
    mutationType: string;
    predictedClass: string;
    confidenceScore: number;
    uncertaintyScore: number;
  }>;
}

export interface MutationRecord {
  id: number;
  sequenceId: number;
  mutationIdLabel: string | null;
  mutationPosition: number;
  referenceNucleotide: string;
  alternateNucleotide: string;
  mutationType: string;
  annotation: string | null;
}

export interface InteractionRecord {
  id: number;
  predictionId: number;
  mutationPair: string;
  interactionScore: number;
  interactionResult: string;
  evidenceType: string;
}

export interface PredictionDetail {
  id: number;
  prediction: {
    id: number;
    userId: number;
    sequenceId: number;
    predictedClass: string;
    confidenceScore: number;
    uncertaintyScore: number;
    modelVersion: string;
    explanation: ModelExplanation;
    isMultiMutation: boolean;
    createdAt: string;
  };
  sequence: {
    id: number;
    geneName: string;
    referenceSequence: string;
    mutatedSequence: string;
    createdAt: string;
  };
  mutations: MutationRecord[];
  interactions: InteractionRecord[];
}

export interface DashboardStats {
  totalPredictions: number;
  highImpact: number;
  lowImpact: number;
  uncertain: number;
  multiMutationCount: number;
  avgConfidence: number;
  impactDistribution: Array<{ name: string; count: number; fill: string }>;
  activitySeries: Array<{ date: string; total: number; high: number; low: number; uncertain: number }>;
  recentPredictions: Array<{
    id: number;
    geneName: string;
    predictedClass: string;
    confidenceScore: number;
    uncertaintyScore: number;
    isMultiMutation: boolean;
    createdAt: string;
    mutationSummary: string;
  }>;
}

export interface ModelStatusResponse {
  modelName: string;
  modelVersion: string;
  status: string;
  isTrained: boolean;
  architecture: {
    transformer: string;
    gnn: string;
    uncertainty: string;
  };
  datasetInfo: {
    name: string;
    sampleCount: number;
    clinvarReferenceCount: number;
    syntheticDemoCount: number;
  };
  disclaimer: string;
}

export interface ModelMetricsResponse {
  records: Array<{
    id: number;
    modelName: string;
    datasetName: string;
    trainingAccuracy: number;
    validationAccuracy: number;
    f1Score: number;
    precisionScore: number;
    recallScore: number;
    modelVersion: string;
    status: string;
    notes: string | null;
    trainedAt: string;
  }>;
  lossHistory: Array<{
    epoch: number;
    trainLoss: number;
    valLoss: number;
    valAccuracy: number;
  }>;
  latestMetrics: {
    datasetName: string;
    trainingAccuracy: number;
    validationAccuracy: number;
    precisionScore: number;
    recallScore: number;
    f1Score: number;
    trainedAt: string;
  } | null;
}

// Token held strictly in JS memory (never localStorage/sessionStorage)
let inMemoryToken: string | null = null;
let firebaseTokenResolver: (() => Promise<string | null>) | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function setFirebaseTokenResolver(resolver: (() => Promise<string | null>) | null) {
  firebaseTokenResolver = resolver;
}

async function getActiveToken(): Promise<string | null> {
  if (inMemoryToken) return inMemoryToken;
  if (firebaseTokenResolver) return firebaseTokenResolver();
  return null;
}

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await getActiveToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function downloadPdfReport(predictionId: number, geneName: string): Promise<void> {
  const token = await getActiveToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`/api/reports/${predictionId}`, { headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: 'PDF download failed.' }));
    throw new Error(errBody.error || 'PDF download failed.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `mutation_report_${predictionId}_${geneName.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
