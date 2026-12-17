# Biological Mutation Impact Predictor

A Deep Learning-Based Genetic Mutation Analysis System combining a 3-mer DNA Transformer encoder, Graph Attention Network (GAT), Monte Carlo dropout uncertainty calibration, PostgreSQL persistence, and automated PDF reporting.

> **Scientific Disclaimer:** This is an educational research prototype running an experimental CPU baseline model. It is **not** a clinically validated genetic diagnostic tool and must **not** be used to establish disease risk or clinical significance.

## Project Structure

```
biological-mutation-predictor/
├── src/
│   ├── components/         # Navbar, Footer, SequenceDiffViewer, MutationGraphSvg
│   ├── context/            # AuthContext (JWT + Firebase Google Sign-In)
│   ├── db/                 # Drizzle ORM PostgreSQL schema, config, and pool
│   ├── lib/                # scrypt + JWT utilities, Firebase Web & Admin SDKs
│   ├── middleware/         # Bearer auth verification & DB user sync
│   ├── ml/                 # CPU DNA Transformer + GAT engine, FASTA/VCF parser, training
│   ├── pages/              # Landing, Auth, Dashboard, Analyze, Multi-Mutation, Results, History, About
│   └── services/           # Typed API client and PDFKit report generator
├── deep_learning/
│   ├── datasets/           # ClinVar-inspired canonical benchmark + synthetic supplement
│   ├── transformer/        # PyTorch DNATransformerEncoder (reference module)
│   ├── gnn/                # PyTorch GraphAttentionLayer & MutationGNN (reference module)
│   ├── hybrid_model/       # PyTorch HybridMutationImpactModel (reference module)
│   ├── training/           # PyTorch training & sklearn evaluation pipeline
│   └── saved_models/       # Trained CPU baseline checkpoint JSON
├── backend/                # FastAPI reference API module
├── database/               # PostgreSQL DDL schema.sql
├── tests/                  # Automated pipeline tests
├── server.ts               # Live Express + Vite + Drizzle + PDFKit backend
├── docker-compose.yml      # Multi-container Postgres + Web + Python ML API orchestration
└── requirements.txt        # Python dependencies for PyTorch / FastAPI environment
```

## Setup & Execution Commands

### 1. Live Web Application (Node.js + Express + Vite + PostgreSQL)

```bash
npm install
npx tsx src/ml/trainBaseline.ts   # Train/refresh CPU baseline checkpoint
npm run dev                       # Starts Express + Vite on port 3000
```

### 2. Database Setup (PostgreSQL)

The live environment uses Cloud SQL PostgreSQL via Drizzle ORM (`src/db/schema.ts`). For standalone local PostgreSQL:

```bash
psql -U postgres -d mutation_predictor -f database/schema.sql
```

### 3. Standalone Python / PyTorch / FastAPI Stack

```bash
pip install -r requirements.txt
python deep_learning/training/train_pytorch.py
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

### 4. Automated Tests

```bash
npx tsx tests/test_pipeline.ts
npm run lint
npm run build
```
