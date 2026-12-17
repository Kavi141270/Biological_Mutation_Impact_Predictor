import torch
import torch.nn as nn
import torch.nn.functional as F


class GraphAttentionLayer(nn.Module):
    """Graph Attention Network (GAT) layer for mutation locus & interaction graphs."""

    def __init__(self, in_features: int, out_features: int, dropout: float = 0.15) -> None:
        super().__init__()
        self.W = nn.Linear(in_features, out_features, bias=False)
        self.a = nn.Linear(2 * out_features, 1, bias=False)
        self.leaky_relu = nn.LeakyReLU(0.2)
        self.dropout = nn.Dropout(dropout)

    def forward(self, node_feats: torch.Tensor, adj: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        # node_feats: [N, in_features], adj: [N, N]
        h = self.W(node_feats)
        n = h.size(0)
        h_i = h.unsqueeze(1).expand(n, n, -1)
        h_j = h.unsqueeze(0).expand(n, n, -1)
        e = self.leaky_relu(self.a(torch.cat([h_i, h_j], dim=-1)).squeeze(-1))

        mask = adj > 0
        e = e.masked_fill(~mask, -1e9) + adj * 0.5
        attention = F.softmax(e, dim=-1)
        attention_drop = self.dropout(attention)
        out = torch.tanh(torch.matmul(attention_drop, h))
        return out, attention


class MutationGNN(nn.Module):
    def __init__(self, node_dim: int = 10, hidden_dim: int = 32, out_dim: int = 32) -> None:
        super().__init__()
        self.gat1 = GraphAttentionLayer(node_dim, hidden_dim)
        self.gat2 = GraphAttentionLayer(hidden_dim, out_dim)

    def forward(self, node_feats: torch.Tensor, adj: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        h1, attn1 = self.gat1(node_feats, adj)
        h2, attn2 = self.gat2(h1, adj)
        graph_embedding = h2.mean(dim=0)
        return graph_embedding, attn2
