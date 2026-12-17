import json
from pathlib import Path
import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from deep_learning.transformer.dna_transformer import tokenize_dna_3mers
from deep_learning.hybrid_model.hybrid_predictor import HybridMutationImpactModel

DATASET_FILE = Path(__file__).resolve().parents[1] / "datasets" / "clinvar_reference_benchmark.json"
CHECKPOINT_FILE = Path(__file__).resolve().parents[1] / "saved_models" / "hybrid_pytorch.pt"


def build_bio_vector(sample: dict) -> list[float]:
    inp = sample["input"]
    mtype = inp["mutationType"].lower()
    ann = (inp.get("annotation") or "").lower()
    is_trunc = 1.0 if ("frameshift" in mtype or "nonsense" in mtype) else 0.0
    is_syn = 1.0 if "synonymous" in mtype else 0.0
    is_domain = 1.0 if any(k in ann for k in ["domain", "kinase", "splice", "loop", "ring"]) else 0.0
    cons = float(inp.get("conservationScore", 0.5))
    af = float(inp.get("alleleFrequency", 0.001))
    rarity = max(0.0, min(1.0, 1.0 - min(1.0, af * 50.0)))
    return [0.8 if is_trunc else (0.05 if is_syn else 0.45), is_trunc, is_syn, is_domain, 0.2, 0.1, cons, rarity, 1.0 if "benign" in ann else 0.0, 0.5]


def train_pytorch_baseline(epochs: int = 40, lr: float = 2e-3) -> None:
    with open(DATASET_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    samples = data["samples"]

    train_samples = [s for idx, s in enumerate(samples) if idx % 3 != 2]
    val_samples = [s for idx, s in enumerate(samples) if idx % 3 == 2]

    model = HybridMutationImpactModel()
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-3)
    criterion = nn.CrossEntropyLoss()
    adj = torch.tensor([[1.0, 0.7, 0.9], [0.7, 1.0, 0.3], [0.9, 0.3, 1.0]], dtype=torch.float32)

    for epoch in range(1, epochs + 1):
        model.train()
        total_loss = 0.0
        for s in train_samples:
            inp = s["input"]
            ref_tok = torch.tensor([tokenize_dna_3mers(inp["referenceSequence"])], dtype=torch.long)
            mut_tok = torch.tensor([tokenize_dna_3mers(inp["mutatedSequence"])], dtype=torch.long)
            bio = torch.tensor(build_bio_vector(s), dtype=torch.float32)
            nodes = torch.stack([bio, bio * 0.5, bio * 0.8], dim=0)
            target = torch.tensor(s["label"], dtype=torch.long)

            optimizer.zero_grad()
            logits = model(ref_tok, mut_tok, nodes, adj, bio)
            loss = criterion(logits, target)
            loss.backward()
            optimizer.step()
            total_loss += float(loss.item())

    model.eval()
    y_true, y_pred = [], []
    with torch.no_grad():
        for s in val_samples:
            inp = s["input"]
            ref_tok = torch.tensor([tokenize_dna_3mers(inp["referenceSequence"])], dtype=torch.long)
            mut_tok = torch.tensor([tokenize_dna_3mers(inp["mutatedSequence"])], dtype=torch.long)
            bio = torch.tensor(build_bio_vector(s), dtype=torch.float32)
            nodes = torch.stack([bio, bio * 0.5, bio * 0.8], dim=0)
            logits = model(ref_tok, mut_tok, nodes, adj, bio)
            y_true.append(s["label"])
            y_pred.append(int(torch.argmax(logits).item()))

    acc = accuracy_score(y_true, y_pred)
    prec, rec, f1, _ = precision_recall_fscore_support(y_true, y_pred, average="macro", zero_division=0)
    CHECKPOINT_FILE.parent.mkdir(parents=True, exist_ok=True)
    torch.save(model.state_dict(), CHECKPOINT_FILE)
    print(f"Saved PyTorch checkpoint to {CHECKPOINT_FILE} | val_acc={acc:.4f} | f1={f1:.4f} | prec={prec:.4f} | rec={rec:.4f}")


if __name__ == "__main__":
    train_pytorch_baseline()
