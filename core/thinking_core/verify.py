"""Prova de treino: confere um treino feito no PC de alguém antes de aceitar o modelo.

1. Cada checkpoint tem o hash, o passo e o hash dos pesos que o registro encadeado declarou.
2. Cada lote registrado é o que a semente do servidor manda usar.
3. Trechos sorteados são refeitos do zero e o resultado precisa bater (com folga para diferenças
   de arredondamento entre placas).
"""
import hashlib
import random

import torch

from . import engine
from .media import unit_of


def _delta(model, base):
    return torch.cat([(p.detach().cpu().double() - base[n]).flatten() for n, p in model.named_parameters()])


def _snapshot(model):
    return {n: p.detach().cpu().double().clone() for n, p in model.named_parameters()}


def verify(cfg, params, segment_paths, init_path, data_for, device, samples=2, budget=None, on_progress=None, rng=None):
    """params: parâmetros do trabalho 'verify'. data_for(k) devolve os tokens usados no ticket k.
    Devolve (ok, motivo, modelo_final)."""
    seed, batch, lr = int(params["seed"]), int(params["batch"]), float(params["lr"])
    segments, logs = params["segments"], params["logs"]
    unit = unit_of(cfg["modality"])
    context = cfg["context"]

    def start_state(k):
        if k > 0:
            model, opt, step = engine.load_state(segment_paths[k - 1], cfg, device, lr)
            return model, opt, step
        if init_path:
            model, opt, _ = engine.load_state(init_path, cfg, device, lr)
            return model, opt, 0
        model = engine.build(cfg, seed, device)
        return model, engine.make_optimizer(model, lr), 0

    # 1 e 2: conferências baratas em todos os trechos
    previous = 0
    spans = []
    for k, seg in enumerate(segments):
        if engine.file_sha256(segment_paths[k]) != seg["sha256"]:
            return False, f"o checkpoint {k} não é o arquivo declarado", None
        model, _, step = engine.load_state(segment_paths[k], cfg, "cpu", lr)
        log = logs[k]
        if step != seg["step"] or step < previous:
            return False, f"o passo do checkpoint {k} não bate", None
        if step > previous:
            if not log or log[-1]["step"] != step:
                return False, f"o registro do trecho {k} não chega até o checkpoint", None
            if log[-1]["weights"] != engine.weights_hash(model):
                return False, f"os pesos do checkpoint {k} não são os do registro", None
            data = data_for(k)
            for e in log:
                if not previous < e["step"] <= step:
                    return False, f"passo fora do trecho {k}", None
                _, digest = engine.batch_for(data, seed, e["step"] - 1, batch, context, unit)
                if digest != e["batch"]:
                    return False, f"o trecho {k} não usou os dados sorteados pelo servidor", None
        spans.append((previous, step))
        previous = step
    if previous == 0:
        return False, "nenhum passo de treino", None

    # 3: refaz o último trecho e outros sorteados
    worked = [k for k, (a, b) in enumerate(spans) if b > a]
    rng = rng or random.SystemRandom()
    chosen = {worked[-1], *rng.sample(worked[:-1], min(samples - 1, len(worked) - 1))}
    # Quantos passos refazer em cada trecho. Se o trecho for grande demais para esta máquina,
    # refaz só o começo e compara as perdas registradas (conferência parcial).
    lengths = {k: spans[k][1] - spans[k][0] for k in chosen}
    if budget:
        lengths = {k: min(n, budget) for k, n in lengths.items()}
    total = sum(lengths.values())
    done = 0
    partial = False
    for k in sorted(chosen):
        a, b = spans[k]
        model, opt, _ = start_state(k)
        base = _snapshot(model)
        data = data_for(k)
        logged = {e["step"]: e["loss"] for e in logs[k]}
        ratios = []
        model.train()
        for step in range(a, a + lengths[k]):
            block, _ = engine.batch_for(data, seed, step, batch, context, unit)
            loss = engine.train_step(model, opt, block, device, engine.lr_at(step, lr), dropout_seed=seed + step)
            if step + 1 in logged:
                ratios.append(abs(loss - logged[step + 1]) / max(loss, 0.1))
            done += 1
            if on_progress:
                on_progress(done / total)
        if ratios and sum(ratios) / len(ratios) > 0.1:
            return False, f"as perdas do trecho {k} não batem com o registro", None
        if lengths[k] < b - a:
            if not ratios:
                return False, f"o trecho {k} não tem registro suficiente para conferir", None
            partial = True
            continue
        claimed, _, _ = engine.load_state(segment_paths[k], cfg, "cpu", lr)
        mine, theirs = _delta(model, base), _delta(claimed, base)
        cos = float(mine @ theirs / (mine.norm() * theirs.norm() + 1e-12))
        size = float(theirs.norm() / (mine.norm() + 1e-12))
        if cos < 0.8 or not 0.75 < size < 1.33:
            return False, f"o trecho {k} refeito não bate (semelhança {cos:.2f}, tamanho {size:.2f})", None

    final, _, _ = engine.load_state(segment_paths[-1], cfg, device, lr)
    return True, "conferência parcial" if partial else "treino conferido", final


def entry_hash(e):
    """Mesma conta de entryHash() em web/lib/local.ts."""
    return hashlib.sha256(f"{e['step']}|{e['loss']:.6f}|{e['weights']}|{e['batch']}|{e['prev']}".encode()).hexdigest()
