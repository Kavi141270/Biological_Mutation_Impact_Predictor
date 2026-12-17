import math
import torch
import torch.nn as nn

BASES = ["A", "C", "G", "T"]
SPECIAL_TOKENS = ["<PAD>", "<CLS>", "<EOS>", "<UNK>"]


def build_kmer_vocab(k: int = 3) -> dict[str, int]:
    vocab = {tok: idx for idx, tok in enumerate(SPECIAL_TOKENS)}
    idx = len(SPECIAL_TOKENS)
    for b1 in BASES:
        for b2 in BASES:
            for b3 in BASES:
                vocab[b1 + b2 + b3] = idx
                idx += 1
    return vocab


KMER_VOCAB = build_kmer_vocab(3)


def tokenize_dna_3mers(sequence: str, max_len: int = 48) -> list[int]:
    seq = sequence.upper().strip()
    tokens = [KMER_VOCAB["<CLS>"]]
    for i in range(0, max(0, len(seq) - 2)):
        if len(tokens) >= max_len - 1:
            break
        kmer = seq[i : i + 3]
        tokens.append(KMER_VOCAB.get(kmer, KMER_VOCAB["<UNK>"]))
    tokens.append(KMER_VOCAB["<EOS>"])
    while len(tokens) < max_len:
        tokens.append(KMER_VOCAB["<PAD>"])
    return tokens[:max_len]


class SinusoidalPositionalEncoding(nn.Module):
    def __init__(self, d_model: int, max_len: int = 128) -> None:
        super().__init__()
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len, dtype=torch.float32).unsqueeze(1)
        div_term = torch.exp(
            torch.arange(0, d_model, 2, dtype=torch.float32) * (-math.log(10000.0) / d_model)
        )
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        self.register_buffer("pe", pe.unsqueeze(0))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return x + self.pe[:, : x.size(1)]


class DNATransformerEncoder(nn.Module):
    """Trainable PyTorch 3-mer DNA Transformer Encoder."""

    def __init__(
        self,
        vocab_size: int = len(KMER_VOCAB),
        d_model: int = 64,
        nhead: int = 4,
        num_layers: int = 2,
        dim_feedforward: int = 128,
        dropout: float = 0.1,
    ) -> None:
        super().__init__()
        self.embedding = nn.Embedding(vocab_size, d_model, padding_idx=0)
        self.pos_encoding = SinusoidalPositionalEncoding(d_model)
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=dim_feedforward,
            dropout=dropout,
            activation="gelu",
            batch_first=True,
        )
        self.encoder = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)
        self.norm = nn.LayerNorm(d_model)

    def forward(self, token_ids: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        pad_mask = token_ids == 0
        x = self.pos_encoding(self.embedding(token_ids))
        encoded = self.norm(self.encoder(x, src_key_padding_mask=pad_mask))
        cls_repr = encoded[:, 0, :]
        valid_mask = (~pad_mask).unsqueeze(-1).float()
        mean_repr = (encoded * valid_mask).sum(dim=1) / valid_mask.sum(dim=1).clamp(min=1.0)
        pooled = 0.35 * cls_repr + 0.65 * mean_repr
        return pooled, encoded
