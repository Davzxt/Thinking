"""Constrói a rede a partir da configuração JSON da arquitetura (espelho de web/lib/arch.ts).

Nada aqui executa código vindo do usuário: a configuração só escolhe blocos prontos e números.
"""
import math

import torch
import torch.nn as nn
import torch.nn.functional as F


def vocab_size(cfg):
    return 4096 if cfg.get("tokenizer") == "bpe4096" else 256


def make_norm(cfg):
    d = cfg["dim"]
    return nn.RMSNorm(d) if cfg.get("norm", "rms") == "rms" else nn.LayerNorm(d)


def rope_tables(T, hd, device):
    inv = 1.0 / (10000 ** (torch.arange(0, hd, 2, device=device).float() / hd))
    f = torch.outer(torch.arange(T, device=device).float(), inv)
    return torch.cos(f), torch.sin(f)


def apply_rope(x, cos, sin):
    cos, sin = cos.to(x.dtype), sin.to(x.dtype)
    x1, x2 = x[..., 0::2], x[..., 1::2]
    return torch.stack((x1 * cos - x2 * sin, x1 * sin + x2 * cos), -1).flatten(-2)


class Attention(nn.Module):
    def __init__(self, d, b):
        super().__init__()
        self.h, self.window, self.rope = b["heads"], b.get("window", 0), b.get("rope", True)
        self.qkv = nn.Linear(d, 3 * d, bias=False)
        self.proj = nn.Linear(d, d, bias=False)

    def forward(self, x):
        B, T, C = x.shape
        q, k, v = self.qkv(x).view(B, T, 3, self.h, C // self.h).permute(2, 0, 3, 1, 4)
        if self.rope:
            cos, sin = rope_tables(T, C // self.h, x.device)
            q, k = apply_rope(q, cos, sin), apply_rope(k, cos, sin)
        if self.window and self.window < T:
            i = torch.arange(T, device=x.device)
            dist = i[:, None] - i[None, :]
            mask = (dist >= 0) & (dist < self.window)
            y = F.scaled_dot_product_attention(q, k, v, attn_mask=mask)
        else:
            y = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        return self.proj(y.transpose(1, 2).reshape(B, T, C))


class MLP(nn.Module):
    def __init__(self, d, b):
        super().__init__()
        h = round(d * b["mult"])
        self.act = b.get("activation", "swiglu")
        self.up = nn.Linear(d, h, bias=False)
        self.gate = nn.Linear(d, h, bias=False) if self.act == "swiglu" else None
        self.down = nn.Linear(h, d, bias=False)

    def forward(self, x):
        u = self.up(x)
        if self.act == "swiglu":
            u = F.silu(self.gate(x)) * u
        elif self.act == "gelu":
            u = F.gelu(u)
        else:
            u = F.relu(u).square()
        return self.down(u)


class GRU(nn.Module):
    def __init__(self, d, b):
        super().__init__()
        self.rnn = nn.GRU(d, b["hidden"], batch_first=True)
        self.out = nn.Linear(b["hidden"], d, bias=False)

    def forward(self, x):
        y, _ = self.rnn(x.float())
        return self.out(y.to(x.dtype))


class Conv(nn.Module):
    def __init__(self, d, b):
        super().__init__()
        self.k = b["kernel"]
        self.depth = nn.Conv1d(d, d, self.k, groups=d, bias=False)
        self.mix = nn.Linear(d, d, bias=False)

    def forward(self, x):
        y = F.pad(x.transpose(1, 2), (self.k - 1, 0))  # causal: só olha para trás
        return self.mix(F.gelu(self.depth(y).transpose(1, 2)))


class MoE(nn.Module):
    def __init__(self, d, b):
        super().__init__()
        self.k = b["topk"]
        self.router = nn.Linear(d, b["experts"], bias=False)
        self.experts = nn.ModuleList(MLP(d, {"mult": b["mult"], "activation": "swiglu"}) for _ in range(b["experts"]))

    def forward(self, x):
        flat = x.reshape(-1, x.shape[-1])
        weights, idx = self.router(flat).topk(self.k, dim=-1)
        weights = weights.softmax(-1)
        out = torch.zeros_like(flat)
        for e, expert in enumerate(self.experts):
            rows, slot = (idx == e).nonzero(as_tuple=True)
            if rows.numel():
                out.index_add_(0, rows, expert(flat[rows]) * weights[rows, slot, None].to(flat.dtype))
        return out.view_as(x)


class Ngram(nn.Module):
    """Embeddings de n-gramas por hash: a memória de contagens, dentro da rede."""

    def __init__(self, d, b):
        super().__init__()
        self.orders, self.buckets = b["orders"], b["buckets"]
        self.tables = nn.ModuleList(nn.Embedding(self.buckets, d) for _ in self.orders)

    def forward(self, x, idx):
        out = 0
        for n, table in zip(self.orders, self.tables):
            h = idx.clone()
            for back in range(1, n):
                prev = F.pad(idx, (back, 0))[:, : idx.shape[1]]
                h = (h * 1000003 + prev + 1) % 2147483647
            out = out + table(h % self.buckets)
        return out / math.sqrt(len(self.orders))


KINDS = {"attention": Attention, "mlp": MLP, "gru": GRU, "conv": Conv, "moe": MoE}


class Residual(nn.Module):
    def __init__(self, cfg, b):
        super().__init__()
        self.norm = make_norm(cfg)
        self.body = KINDS[b["type"]](cfg["dim"], b)
        self.drop = nn.Dropout(cfg.get("dropout", 0.0))

    def forward(self, x):
        return x + self.drop(self.body(self.norm(x)))


class ThinkingNet(nn.Module):
    def __init__(self, cfg):
        super().__init__()
        self.cfg = cfg
        d, V = cfg["dim"], vocab_size(cfg)
        self.emb = nn.Embedding(V, d)
        layers = []
        for b in cfg["blocks"]:
            if b["type"] == "repeat":
                layers += [Residual(cfg, x) for _ in range(b["times"]) for x in b["body"]]
            elif b["type"] == "ngram":
                layers.append(Ngram(d, b))
            else:
                layers.append(Residual(cfg, b))
        self.layers = nn.ModuleList(layers)
        self.final = make_norm(cfg)
        self.head = None if cfg.get("tieOutput", True) else nn.Linear(d, V, bias=False)
        self.apply(self._init)
        scale = 0.02 / math.sqrt(2 * max(len(layers), 1))
        for m in self.modules():
            if isinstance(m, Attention):
                nn.init.normal_(m.proj.weight, std=scale)
            elif isinstance(m, MLP):
                nn.init.normal_(m.down.weight, std=scale)

    @staticmethod
    def _init(m):
        if isinstance(m, (nn.Linear, nn.Embedding)):
            nn.init.normal_(m.weight, std=0.02)

    def forward(self, idx):
        x = self.emb(idx)
        for layer in self.layers:
            x = x + layer(x, idx) if isinstance(layer, Ngram) else layer(x)
        x = self.final(x)
        return x @ self.emb.weight.T if self.head is None else self.head(x)


def num_params(model):
    return sum(p.numel() for p in model.parameters())
