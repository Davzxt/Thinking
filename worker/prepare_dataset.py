"""Prepara um dataset: converte em tokens, separa treino/validação/teste, cifra e envia.

Exemplos:
  python prepare_dataset.py --slug wikipedia-pt --tokenizer bpe4096 --modality text --input wiki.txt
  python prepare_dataset.py --slug minhas-fotos --modality image --input pasta_de_fotos/
Destino: --out PASTA (na VPS: data/storage).
Precisa de DATASET_KEY_SECRET igual ao do site.
"""
import argparse
import csv
import json
import os
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "core"))
from thinking_core import data as D  # noqa: E402
from thinking_core import media  # noqa: E402

SHARD_TOKENS = 1_000_000


def files(path, exts):
    p = pathlib.Path(path)
    if p.is_file():
        return [p]
    return sorted(f for f in p.rglob("*") if f.suffix.lower() in exts)


def load(args):
    """Devolve (tokens, caracteres_por_token)."""
    if args.modality in ("text", "code", "multimodal"):
        exts = {".txt", ".md"} if args.modality == "text" else {".txt", ".md", ".py", ".js", ".ts", ".java", ".c", ".rs", ".go"}
        text = "\n".join(f.read_text(encoding="utf-8", errors="replace") for f in files(args.input, exts))
        if args.tokenizer == "bpe4096":
            tok = D.bpe()
            parts = [text[i : i + 100_000] for i in range(0, len(text), 100_000)]
            ids = np.concatenate([np.array(e.ids, dtype=np.uint16) for e in tok.encode_batch(parts)])
        else:
            ids = np.frombuffer(text.encode("utf-8"), dtype=np.uint8)
        return ids, len(text) / max(len(ids), 1)
    if args.modality == "image":
        parts = [media.read_image(f) for f in files(args.input, {".png", ".jpg", ".jpeg", ".webp", ".bmp"})]
    elif args.modality == "video":
        parts = [media.read_clips(f) for f in files(args.input, {".gif", ".webp", ".png"})]
    elif args.modality == "audio":
        parts = [media.read_wav(f) for f in files(args.input, {".wav"})]
    else:
        values = []
        for f in files(args.input, {".csv"}):
            with open(f, newline="", encoding="utf-8") as fh:
                for row in csv.reader(fh):
                    try:
                        values.append(float(row[args.column]))
                    except (ValueError, IndexError):
                        pass
        parts = [media.quantize_series(values)]
    ids = np.concatenate(parts)
    return ids, 1.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--slug", required=True)
    ap.add_argument("--input", required=True)
    ap.add_argument("--modality", required=True, choices=["text", "code", "image", "audio", "video", "timeseries", "multimodal"])
    ap.add_argument("--tokenizer", default="bytes", choices=["bytes", "bpe4096"])
    ap.add_argument("--column", type=int, default=0, help="coluna do CSV (séries temporais)")
    ap.add_argument("--eval-tokens", type=int, default=200_000, help="tamanho máximo de validação e de teste")
    ap.add_argument("--out", required=True, help="pasta de arquivos (na VPS: data/storage)")
    args = ap.parse_args()
    secret = os.environ.get("DATASET_KEY_SECRET") or "dev-only-DATASET_KEY_SECRET-nao-use-em-producao-0000000000"

    ids, chars_per_token = load(args)
    unit = media.unit_of(args.modality)
    step = unit or 1
    n = len(ids) // step  # em exemplos
    hold = min(args.eval_tokens // step or 1, max(1, n // 20))
    if n < hold * 2 + 2 or len(ids) < 4096:
        sys.exit(f"Dados insuficientes: {len(ids)} tokens. Junte mais arquivos.")
    train = ids[: (n - 2 * hold) * step]
    val = ids[(n - 2 * hold) * step : (n - hold) * step]
    test = ids[(n - hold) * step : n * step]

    shard = SHARD_TOKENS - SHARD_TOKENS % step
    count = max(1, len(train) // shard)
    shard = min(shard, len(train) // count - (len(train) // count) % step)

    path = f"{args.slug}/{args.tokenizer}"
    root = pathlib.Path(args.out)

    def put(name, blob):
        dest = root / "datasets" / path / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(blob)

    for i in range(count):
        put(f"train-{i:05d}.bin.enc", D.encrypt(train[i * shard : (i + 1) * shard].tobytes(), D.shard_key(secret, path, i)))
    for name, part in (("val", val), ("test", test)):
        put(f"{name}.bin.enc", D.encrypt(part.tobytes(), D.shard_key(secret, path, name)))
    manifest = {
        "train_shards": count,
        "shard_bytes": shard * ids.itemsize,
        "dtype": "u16" if ids.itemsize == 2 else "u8",
        "val_units": round(len(val) * chars_per_token),
        "test_units": round(len(test) * chars_per_token),
    }
    put("manifest.json", json.dumps(manifest).encode())
    print(f"pronto: {path}  {count} blocos de treino, {len(val)} de validação, {len(test)} de teste")
    print(manifest)


if __name__ == "__main__":
    main()
