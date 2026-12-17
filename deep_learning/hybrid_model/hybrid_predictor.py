import torch
import torch.nn as nn
import torch.nn.functional as F
from deep_learning.transformer.dna_transformer import DNATransformerEncoder
from deep_learning.gnn.mutation_gnn import MutationGNN


class HybridMutationImpactModel(nn.Module):
    """Hybrid DNA Transformer + GAT Classifier with MC-Dropout Uncertainty."""

    def __init__(self, d_model: int = 64, gnn_dim: int = 32, bio_dim: int = 10, num_classes: int = 3) -> None:
        super().__init__()
        self.transformer = DNATransformerEncoder(d_model=d_model)
        self.gnn = MutationGNN(node_dim=bio_dim, hidden_dim=gnn_dim, out_dim=gnn_dim)
        self.dropout = nn.Dropout(0.15)
        self.classifier = nn.Sequential(
            nn.Linear(d_model + gnn_dim + bio_dim, 64),
            nn.GELU(),
            nn.Dropout(0.15),
            nn.Linear(64, num_classes),
        )

    def forward(
        self,
        ref_tokens: torch.Tensor,
        mut_tokens: torch.Tensor,
        node_feats: torch.Tensor,
        adj: torch.Tensor,
        bio_vec: torch.Tensor,
    ) -> torch.Tensor:
        ref_emb, _ = self.transformer(ref_tokens)
        mut_emb, _ = self.transformer(mut_tokens)
        seq_delta = mut_emb - ref_emb
        graph_emb, _ = self.gnn(node_feats, adj)
        combined = torch.cat([seq_delta.squeeze(0), graph_emb, bio_vec], dim=-1)
        return self.classifier(self.dropout(combined))

    def predict_with_uncertainty(
        self,
        ref_tokens: torch.Tensor,
        mut_tokens: torch.Tensor,
        node_feats: torch.Tensor,
        adj: torch.Tensor,
        bio_vec: torch.Tensor,
        mc_passes: int = 12,
    ) -> dict[str, object]:
        self.train()  # Enable MC dropout
        probs_list = []
        with torch.no_grad():
            for _ in range(mc_passes):
                logits = self.forward(ref_tokens, mut_tokens, node_feats, adj, bio_vec)
                probs_list.append(F.softmax(logits, dim=-1))
        stacked = torch.stack(probs_list, dim=0)
        mean_probs = stacked.mean(dim=0)
        entropy = -(mean_probs * torch.log(mean_probs.clamp(min=1e-7))).sum().item() / 1.0986
        pred_idx = int(torch.argmax(mean_probs).item())
        return {
            "predicted_class_index": pred_idx,
            "probabilities": mean_probs.tolist(),
            "confidence": float(mean_probs[pred_idx].item()),
            "uncertainty": float(min(0.95, entropy)),
        }
