-- PostgreSQL Relational Schema for Biological Mutation Impact Predictor
-- Matches src/db/schema.ts (Drizzle ORM)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genetic_sequences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gene_name TEXT NOT NULL,
  reference_sequence TEXT NOT NULL,
  mutated_sequence TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sequences_user_id ON genetic_sequences(user_id);

CREATE TABLE IF NOT EXISTS mutations (
  id SERIAL PRIMARY KEY,
  sequence_id INTEGER NOT NULL REFERENCES genetic_sequences(id) ON DELETE CASCADE,
  mutation_id_label TEXT,
  mutation_position INTEGER NOT NULL,
  reference_nucleotide TEXT NOT NULL,
  alternate_nucleotide TEXT NOT NULL,
  mutation_type TEXT NOT NULL,
  annotation TEXT
);
CREATE INDEX IF NOT EXISTS idx_mutations_sequence_id ON mutations(sequence_id);

CREATE TABLE IF NOT EXISTS predictions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sequence_id INTEGER NOT NULL REFERENCES genetic_sequences(id) ON DELETE CASCADE,
  predicted_class TEXT NOT NULL,
  confidence_score DOUBLE PRECISION NOT NULL,
  uncertainty_score DOUBLE PRECISION NOT NULL,
  model_version TEXT NOT NULL,
  explanation JSONB NOT NULL,
  is_multi_mutation BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_predictions_user_id ON predictions(user_id);
CREATE INDEX IF NOT EXISTS idx_predictions_created_at ON predictions(created_at);

CREATE TABLE IF NOT EXISTS mutation_interactions (
  id SERIAL PRIMARY KEY,
  prediction_id INTEGER NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
  mutation_pair TEXT NOT NULL,
  interaction_score DOUBLE PRECISION NOT NULL,
  interaction_result TEXT NOT NULL,
  evidence_type TEXT NOT NULL DEFAULT 'Model-Predicted'
);
CREATE INDEX IF NOT EXISTS idx_interactions_prediction_id ON mutation_interactions(prediction_id);

CREATE TABLE IF NOT EXISTS model_training_records (
  id SERIAL PRIMARY KEY,
  model_name TEXT NOT NULL,
  dataset_name TEXT NOT NULL,
  training_accuracy DOUBLE PRECISION NOT NULL,
  validation_accuracy DOUBLE PRECISION NOT NULL,
  f1_score DOUBLE PRECISION NOT NULL,
  precision_score DOUBLE PRECISION NOT NULL,
  recall_score DOUBLE PRECISION NOT NULL,
  model_version TEXT NOT NULL,
  status TEXT NOT NULL,
  notes TEXT,
  trained_at TIMESTAMP NOT NULL DEFAULT NOW()
);
