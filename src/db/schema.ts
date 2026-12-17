import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const geneticSequences = pgTable(
  'genetic_sequences',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    geneName: text('gene_name').notNull(),
    referenceSequence: text('reference_sequence').notNull(),
    mutatedSequence: text('mutated_sequence').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_sequences_user_id').on(table.userId)],
);

export const mutations = pgTable(
  'mutations',
  {
    id: serial('id').primaryKey(),
    sequenceId: integer('sequence_id')
      .references(() => geneticSequences.id, { onDelete: 'cascade' })
      .notNull(),
    mutationIdLabel: text('mutation_id_label'),
    mutationPosition: integer('mutation_position').notNull(),
    referenceNucleotide: text('reference_nucleotide').notNull(),
    alternateNucleotide: text('alternate_nucleotide').notNull(),
    mutationType: text('mutation_type').notNull(),
    annotation: text('annotation'),
  },
  (table) => [index('idx_mutations_sequence_id').on(table.sequenceId)],
);

export const predictions = pgTable(
  'predictions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sequenceId: integer('sequence_id')
      .references(() => geneticSequences.id, { onDelete: 'cascade' })
      .notNull(),
    predictedClass: text('predicted_class').notNull(),
    confidenceScore: doublePrecision('confidence_score').notNull(),
    uncertaintyScore: doublePrecision('uncertainty_score').notNull(),
    modelVersion: text('model_version').notNull(),
    explanation: jsonb('explanation').notNull(),
    isMultiMutation: boolean('is_multi_mutation').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_predictions_user_id').on(table.userId),
    index('idx_predictions_created_at').on(table.createdAt),
  ],
);

export const mutationInteractions = pgTable(
  'mutation_interactions',
  {
    id: serial('id').primaryKey(),
    predictionId: integer('prediction_id')
      .references(() => predictions.id, { onDelete: 'cascade' })
      .notNull(),
    mutationPair: text('mutation_pair').notNull(),
    interactionScore: doublePrecision('interaction_score').notNull(),
    interactionResult: text('interaction_result').notNull(),
    evidenceType: text('evidence_type').default('Model-Predicted').notNull(),
  },
  (table) => [index('idx_interactions_prediction_id').on(table.predictionId)],
);

export const modelTrainingRecords = pgTable('model_training_records', {
  id: serial('id').primaryKey(),
  modelName: text('model_name').notNull(),
  datasetName: text('dataset_name').notNull(),
  trainingAccuracy: doublePrecision('training_accuracy').notNull(),
  validationAccuracy: doublePrecision('validation_accuracy').notNull(),
  f1Score: doublePrecision('f1_score').notNull(),
  precisionScore: doublePrecision('precision_score').notNull(),
  recallScore: doublePrecision('recall_score').notNull(),
  modelVersion: text('model_version').notNull(),
  status: text('status').notNull(),
  notes: text('notes'),
  trainedAt: timestamp('trained_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  sequences: many(geneticSequences),
  predictions: many(predictions),
}));

export const geneticSequencesRelations = relations(geneticSequences, ({ one, many }) => ({
  user: one(users, {
    fields: [geneticSequences.userId],
    references: [users.id],
  }),
  mutations: many(mutations),
  predictions: many(predictions),
}));

export const mutationsRelations = relations(mutations, ({ one }) => ({
  sequence: one(geneticSequences, {
    fields: [mutations.sequenceId],
    references: [geneticSequences.id],
  }),
}));

export const predictionsRelations = relations(predictions, ({ one, many }) => ({
  user: one(users, {
    fields: [predictions.userId],
    references: [users.id],
  }),
  sequence: one(geneticSequences, {
    fields: [predictions.sequenceId],
    references: [geneticSequences.id],
  }),
  interactions: many(mutationInteractions),
}));

export const mutationInteractionsRelations = relations(mutationInteractions, ({ one }) => ({
  prediction: one(predictions, {
    fields: [mutationInteractions.predictionId],
    references: [predictions.id],
  }),
}));
