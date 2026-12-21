"""Converte imagem, áudio, vídeo e séries temporais em tokens de 0..255 e de volta."""
import io
import wave

import numpy as np

IMAGE_SIDE = 32  # imagem: 32×32 em tons de cinza
VIDEO_SIDE, VIDEO_FRAMES = 16, 4  # vídeo: 4 quadros 16×16
AUDIO_RATE = 8000
# Cada imagem ou clipe é um exemplo de 1025 tokens: um marcador de início (0) e 1024 pixels.
UNIT = {"image": 1 + IMAGE_SIDE**2, "video": 1 + VIDEO_FRAMES * VIDEO_SIDE**2}


def unit_of(modality):
    return UNIT.get(modality, 0)


def mulaw_encode(x):
    """x em [-1, 1] -> 0..255"""
    y = np.sign(x) * np.log1p(255 * np.minimum(np.abs(x), 1)) / np.log1p(255)
    return ((y + 1) * 127.5).round().astype(np.uint8)


def mulaw_decode(t):
    y = t.astype(np.float32) / 127.5 - 1
    return np.sign(y) * (np.power(256.0, np.abs(y)) - 1) / 255


def read_wav(path):
    with wave.open(str(path)) as w:
        rate, width, channels = w.getframerate(), w.getsampwidth(), w.getnchannels()
        raw = w.readframes(w.getnframes())
    if width != 2:
        raise ValueError(f"{path}: só WAV PCM de 16 bits")
    x = np.frombuffer(raw, "<i2").astype(np.float32).reshape(-1, channels).mean(1) / 32768
    if rate != AUDIO_RATE:
        n = int(len(x) * AUDIO_RATE / rate)
        x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
    return mulaw_encode(x)


def image_tokens(img, side):
    from PIL import ImageOps

    g = ImageOps.fit(img.convert("L"), (side, side))
    return np.asarray(g, dtype=np.uint8).reshape(-1)


def read_image(path):
    from PIL import Image

    with Image.open(path) as im:
        return np.concatenate([[0], image_tokens(im, IMAGE_SIDE)]).astype(np.uint8)


def read_clips(path):
    """GIF ou WebP animado -> exemplos de 4 quadros."""
    from PIL import Image, ImageSequence

    with Image.open(path) as im:
        frames = [image_tokens(f, VIDEO_SIDE) for f in ImageSequence.Iterator(im)]
    clips = [np.concatenate([[0], *frames[i : i + VIDEO_FRAMES]]) for i in range(0, len(frames) - VIDEO_FRAMES + 1, VIDEO_FRAMES)]
    return np.concatenate(clips).astype(np.uint8) if clips else np.zeros(0, np.uint8)


def quantize_series(values):
    """Série numérica -> 256 níveis (entre os percentis 0,5 e 99,5)."""
    x = np.asarray(values, dtype=np.float64)
    lo, hi = np.percentile(x, [0.5, 99.5])
    return np.clip((x - lo) / max(hi - lo, 1e-12) * 255, 0, 255).round().astype(np.uint8)


def encode_output(modality, tokens):
    """Tokens gerados -> arquivo (PNG, WAV ou GIF)."""
    t = np.asarray(tokens, dtype=np.uint8)
    out = io.BytesIO()
    if modality == "audio":
        pcm = (np.clip(mulaw_decode(t), -1, 1) * 32767).astype("<i2")
        with wave.open(out, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(AUDIO_RATE)
            w.writeframes(pcm.tobytes())
        return out.getvalue()
    from PIL import Image

    side = IMAGE_SIDE if modality == "image" else VIDEO_SIDE
    need = side * side * (1 if modality == "image" else VIDEO_FRAMES)
    t = np.pad(t[:need], (0, need - min(len(t), need)))
    frames = [Image.fromarray(f, "L").resize((256, 256), Image.NEAREST) for f in t.reshape(-1, side, side)]
    if modality == "image":
        frames[0].save(out, "PNG")
    else:
        frames[0].save(out, "GIF", save_all=True, append_images=frames[1:], duration=250, loop=0)
    return out.getvalue()
