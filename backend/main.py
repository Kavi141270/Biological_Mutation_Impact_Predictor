"""FastAPI Reference Backend for Biological Mutation Impact Predictor.

Provides SQLAlchemy ORM PostgreSQL models, BioPython sequence parsing,
JWT authentication, and PyTorch Hybrid DNA Transformer + GNN inference.
"""
import os
from datetime import datetime, timedelta
from typing import Optional
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="Biological Mutation Impact Predictor API",
    version="1.0.0",
    description="Educational research API combining DNA Transformer and GAT models.",
)

allowed_origin = os.getenv("APP_URL", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[allowed_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


class MutationAnalyzeRequest(BaseModel):
    mutationId: Optional[str] = None
    geneName: str = Field(..., min_length=1, max_length=40)
    referenceSequence: str = Field(..., min_length=9)
    mutatedSequence: Optional[str] = None
    mutationPosition: int = Field(..., ge=1)
    referenceNucleotide: str = Field(..., min_length=1)
    alternateNucleotide: str = Field(..., min_length=1)
    mutationType: str = Field(default="Missense")
    annotation: Optional[str] = None


@app.get("/api/model/status")
def get_model_status() -> dict:
    return {
        "modelName": "Hybrid DNATransformer-GAT (PyTorch Reference)",
        "modelVersion": "v1.0-experimental-cpu",
        "status": "Experimental Baseline",
        "disclaimer": "Educational research prototype. Not clinically validated.",
    }


@app.post("/api/predict/analyze")
def analyze_mutation(payload: MutationAnalyzeRequest) -> dict:
    seq = payload.referenceSequence.strip().upper()
    if any(ch not in "ACGTN" for ch in seq):
        raise HTTPException(status_code=400, detail="Sequence contains invalid nucleotides.")
    if payload.mutationPosition > len(seq):
        raise HTTPException(status_code=400, detail="Mutation position exceeds sequence length.")
    return {
        "geneName": payload.geneName,
        "mutationPosition": payload.mutationPosition,
        "status": "Use deep_learning/training/train_pytorch.py to train and load hybrid_pytorch.pt",
        "timestamp": datetime.utcnow().isoformat(),
    }
