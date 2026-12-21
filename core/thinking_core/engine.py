"""Treino, avaliação, geração e checkpoints. O mesmo código roda no worker e no app de treino local."""
import contextlib
import hashlib
import io
import json
import math
import os
import time

import numpy as np
import torch
import torch.nn.functional as F
from safetensors import safe_open
from safetensors.torch import save as st_save

from .model import ThinkingNet


def pick_device():
    if torch.cuda.is_available():
        return "cuda"
    return "cpu"


def autocast(device):
    # Só usa precisão mista com bf16. Em placas sem bf16 (ex.: GTX 1650) o fp16 costuma dar NaN.
    if device == "cuda" and torch.cuda.is_bf16_supported():
        return torch.autocast("cuda", dtype=torch.bfloat16)
    return contextlib.nullcontext()


def build(cfg, seed, device):
    """Pesos iniciais determinísticos: gerados na CPU a partir da semente, iguais em qualquer máquina."""
    torch.manual_seed(int(seed))
    model = ThinkingNet(cfg)
    return model.to(device)


def make_optimizer(model, lr):
    decay = [p for p in model.parameters() if p.dim() > 1]
    other = [p for p in model.parameters() if p.dim() <= 1]
    return torch.optim.AdamW([{"params": decay, "weight_decay": 0.05}, {"params": other, "weight_decay": 0.0}], lr=lr, betas=(0.9, 0.95))


def lr_at(step, base, total=None, warmup=100):
    if step < warmup:
        return base * (step + 1) / warmup
    if total:
        t = min(1.0, (step - warmup) / max(1, total - warmup))
        return base * (0.1 + 0.45 * (1 + math.cos(math.pi * t)))
    return base


def batch_for(data, seed, step, batch, context, unit=0):
    """Lote determinístico: depende só da semente e do passo (assim a prova de treino consegue refazer).
    unit > 0: cada exemplo ocupa `unit` tokens (imagem, vídeo) e a janela começa no início de um exemplo."""
    h = hashlib.sha256(f"{seed}:{step}".encode()).digest()
    rng = np.random.default_rng(int.from_bytes(h[:8], "little"))
    if unit:
        context = min(context, unit - 1)
        starts = rng.integers(0, len(data) // unit, size=batch) * unit
    else:
        starts = rng.integers(0, len(data) - context - 1, size=batch)
    block = np.stack([data[s : s + context + 1] for s in starts]).astype(np.int64)
    return block, hashlib.sha256(block.tobytes()).hexdigest()


def train_step(model, opt, block, device, lr, micro=None, dropout_seed=0):
    """Um passo de otimização. `micro` divide o lote em pedaços para caber em placas pequenas."""
    for g in opt.param_groups:
        g["lr"] = lr
    torch.manual_seed(int(dropout_seed) % (2**63))
    t = torch.from_numpy(block).to(device)
    micro = micro or len(t)
    total = 0.0
    for part in t.split(micro):
        x, y = part[:, :-1], part[:, 1:]
        with autocast(device):
            logits = model(x)
            loss = F.cross_entropy(logits.reshape(-1, logits.shape[-1]).float(), y.reshape(-1))
        (loss * (len(part) / len(t))).backward()
        total += loss.item() * len(part) / len(t)
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    opt.zero_grad(set_to_none=True)
    return total / math.log(2)  # bits por token


@torch.no_grad()
def evaluate(model, data, units, device, context, max_tokens=None, batch=8, unit=0):
    """Bits totais / unidades (caracteres no texto). Janela deslizante com metade de sobreposição."""
    model.eval()
    if unit:  # imagens e vídeos: um exemplo por vez, média por pixel
        width = min(context, unit - 1)
        total, count = 0.0, 0
        examples = len(data) // unit if max_tokens is None else max(1, min(len(data), max_tokens) // unit)
        for i in range(0, examples, batch):
            rows = np.stack([data[k * unit : k * unit + width + 1] for k in range(i, min(i + batch, examples))]).astype(np.int64)
            t = torch.from_numpy(rows).to(device)
            with autocast(device):
                logits = model(t[:, :-1])
            total += F.cross_entropy(logits.reshape(-1, logits.shape[-1]).float(), t[:, 1:].reshape(-1), reduction="sum").item()
            count += t[:, 1:].numel()
        model.train()
        return total / math.log(2) / count
    n = len(data) if max_tokens is None else min(len(data), max_tokens)
    arr = np.asarray(data[:n], dtype=np.int64)
    stride = max(1, context // 2)
    total, scored = 0.0, 0
    windows = []
    start = 0
    while scored < n - 1:
        first_target = scored + 1
        start = max(0, first_target - 1 - (context - stride)) if scored else 0
        end = min(n - 1, start + context)
        windows.append((start, end, first_target))
        scored = end
    for i in range(0, len(windows), batch):
        group = windows[i : i + batch]
        width = max(e - s for s, e, _ in group)
        x = torch.zeros(len(group), width, dtype=torch.long)
        y = torch.full((len(group), width), -100, dtype=torch.long)
        for row, (s, e, first) in enumerate(group):
            x[row, : e - s] = torch.from_numpy(arr[s:e])
            y[row, first - 1 - s : e - s] = torch.from_numpy(arr[first : e + 1])
        with autocast(device):
            logits = model(x.to(device))
        total += F.cross_entropy(logits.reshape(-1, logits.shape[-1]).float(), y.to(device).reshape(-1), ignore_index=-100, reduction="sum").item()
    model.train()
    # Normaliza para a fração do conjunto que foi avaliada
    used_units = units * (n / len(data))
    return total / math.log(2) / used_units


def state_bytes(model, opt, step):
    """Checkpoint em safetensors (sem pickle: abrir um arquivo enviado por usuário nunca executa código)."""
    tensors = {f"m.{k}": v.detach().cpu().contiguous() for k, v in model.state_dict().items()}
    names = {id(p): n for n, p in model.named_parameters()}
    for group in opt.param_groups:
        for p in group["params"]:
            st = opt.state.get(p)
            if st:
                n = names[id(p)]
                tensors[f"o.{n}.exp_avg"] = st["exp_avg"].detach().cpu().contiguous().clone()
                tensors[f"o.{n}.exp_avg_sq"] = st["exp_avg_sq"].detach().cpu().contiguous().clone()
                tensors[f"o.{n}.step"] = st["step"].detach().cpu().reshape(1).clone()
    meta = {"step": str(step), "config": json.dumps(model.cfg, sort_keys=True)}
    return st_save(tensors, metadata=meta)


def load_state(path, cfg, device, lr=1e-3):
    model = ThinkingNet(cfg)
    with safe_open(path, framework="pt", device="cpu") as f:
        meta = f.metadata() or {}
        tensors = {k: f.get_tensor(k) for k in f.keys()}
    model.load_state_dict({k[2:]: v for k, v in tensors.items() if k.startswith("m.")}, strict=True)
    model.to(device)
    opt = make_optimizer(model, lr)
    for n, p in model.named_parameters():
        if f"o.{n}.exp_avg" in tensors:
            opt.state[p] = {
                "step": tensors[f"o.{n}.step"].reshape(()).float(),
                "exp_avg": tensors[f"o.{n}.exp_avg"].to(device),
                "exp_avg_sq": tensors[f"o.{n}.exp_avg_sq"].to(device),
            }
    return model, opt, int(meta.get("step", 0))


def weights_hash(model):
    h = hashlib.sha256()
    for _, p in sorted(model.state_dict().items()):
        h.update(p.detach().float().cpu().numpy().tobytes())
    return h.hexdigest()


def file_sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


@torch.no_grad()
def generate(model, ids, n, device, context, temperature=0.8, top_p=0.9, seed=None):
    model.eval()
    g = torch.Generator(device="cpu").manual_seed(int(seed if seed is not None else time.time_ns() % (2**31)))
    ids = list(ids) or [32]
    out = []
    for _ in range(n):
        x = torch.tensor([ids[-context:]], device=device)
        logits = model(x)[0, -1].float().cpu()
        if temperature <= 0:
            nxt = int(logits.argmax())
        else:
            p = (logits / temperature).softmax(-1)
            sp, si = p.sort(descending=True)
            keep = sp.cumsum(0) - sp < top_p
            sp = sp * keep
            nxt = int(si[torch.multinomial(sp / sp.sum(), 1, generator=g)])
        ids.append(nxt)
        out.append(nxt)
    return out
