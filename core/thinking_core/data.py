"""Formato dos datasets: blocos de tokens cifrados (AES-256-GCM) e tokenizadores."""
import hashlib
import hmac
import os

import numpy as np
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_TOK = None


def bpe():
    global _TOK
    if _TOK is None:
        from tokenizers import Tokenizer

        _TOK = Tokenizer.from_file(os.path.join(os.path.dirname(__file__), "tok4096.json"))
    return _TOK


def shard_key(secret: str, path: str, i: int) -> bytes:
    """Mesma derivação de shardKey() em web/lib/local.ts."""
    return hmac.new(secret.encode(), f"{path}:{i}".encode(), hashlib.sha256).digest()


def encrypt(data: bytes, key: bytes) -> bytes:
    nonce = os.urandom(12)
    return nonce + AESGCM(key).encrypt(nonce, data, None)


def decrypt(blob: bytes, key: bytes) -> bytes:
    return AESGCM(key).decrypt(blob[:12], blob[12:], None)


def to_tokens(raw: bytes, dtype: str) -> np.ndarray:
    return np.frombuffer(raw, dtype="<u2" if dtype == "u16" else "u1")


def encode_prompt(cfg, text: str):
    if cfg.get("tokenizer") == "bpe4096":
        return bpe().encode(text).ids
    return list(text.encode("utf-8"))


def decode_text(cfg, ids) -> str:
    if cfg.get("tokenizer") == "bpe4096":
        return bpe().decode(ids)
    return bytes(ids).decode("utf-8", errors="replace")
