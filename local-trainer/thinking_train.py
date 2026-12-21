"""Thinking Train: treina seu modelo no seu PC, 1 hora por dia.

  thinking-train parear --site https://seu-site --codigo ABCD-EFGH
  thinking-train treinar --arch ID --dataset wikipedia-pt
  thinking-train cota

O tempo é contado pelo servidor: mudar o relógio do PC ou editar este programa não dá mais
tempo, porque o modelo só é aceito se o servidor conseguir conferir o treino.
"""
import argparse
import base64
import hashlib
import json
import os
import pathlib
import platform
import sys
import tempfile
import threading
import time

import numpy as np
import requests
import torch
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

HERE = pathlib.Path(__file__).resolve().parent
CORE = HERE.parent / "core"
sys.path.insert(0, str(CORE))

from thinking_core import data as D  # noqa: E402
from thinking_core import engine, media  # noqa: E402
from thinking_core.net import put_file  # noqa: E402
from thinking_core.verify import entry_hash  # noqa: E402

VERSION = "1.0.0"
HOME = pathlib.Path(os.environ.get("THINKING_HOME", pathlib.Path.home() / ".thinking"))
DEVICE_FILE = HOME / "device.json"


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def unb64(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def code_hash():
    """Impressão digital do app. O site pode recusar versões que não são as oficiais."""
    h = hashlib.sha256()
    for f in sorted([pathlib.Path(__file__).resolve(), *CORE.glob("thinking_core/*.py")], key=lambda p: p.name):
        h.update(f.name.encode() + f.read_bytes().replace(b"\r\n", b"\n"))
    return h.hexdigest()


def fail(msg):
    sys.exit("Erro: " + msg)


def check(r):
    if r.ok:
        return r.json()
    try:
        fail(r.json()["error"])
    except (ValueError, KeyError):
        fail(f"{r.status_code} {r.text[:200]}")


class Device:
    def __init__(self):
        if not DEVICE_FILE.exists():
            fail("este PC ainda não está ligado à sua conta. Use: thinking-train parear --site URL --codigo CODIGO")
        d = json.loads(DEVICE_FILE.read_text())
        self.site, self.id = d["site"], d["device_id"]
        self.key = Ed25519PrivateKey.from_private_bytes(unb64(d["private_key"]))
        self.server = Ed25519PublicKey.from_public_bytes(unb64(d["server_key"]))

    def call(self, path, body):
        raw = json.dumps(body, separators=(",", ":")).encode()
        ts = str(int(time.time()))
        msg = f"POST\n{path}\n{ts}\n{hashlib.sha256(raw).hexdigest()}".encode()
        headers = {"Content-Type": "application/json", "X-Device-Id": self.id, "X-Timestamp": ts, "X-Signature": b64(self.key.sign(msg))}
        return check(requests.post(self.site + path, data=raw, headers=headers, timeout=60))

    def ticket(self, lease):
        """Só aceita tickets assinados pelo servidor da Thinking."""
        body, sig = lease["ticket"].split(".")
        try:
            self.server.verify(unb64(sig), body.encode())
        except InvalidSignature:
            fail("ticket com assinatura falsa")
        t = json.loads(unb64(body))
        if t["dev"] != self.id:
            fail("esse ticket é de outro aparelho")
        return t


def parear(args):
    site = args.site.rstrip("/")
    if not site.startswith("https://") and "localhost" not in site and "127.0.0.1" not in site:
        fail("o site precisa usar https")
    key = Ed25519PrivateKey.generate()
    public = key.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    hardware = {"os": platform.system(), "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"}
    server = check(requests.get(site + "/api/local/public-key", timeout=30))["public_key"]
    res = check(requests.post(site + "/api/local/pair", json={"code": args.codigo, "public_key": b64(public), "name": platform.node()[:60] or "Meu PC", "hardware": hardware}, timeout=30))
    HOME.mkdir(parents=True, exist_ok=True)
    private = key.private_bytes(serialization.Encoding.Raw, serialization.PrivateFormat.Raw, serialization.NoEncryption())
    fd = os.open(DEVICE_FILE, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump({"site": site, "device_id": res["device_id"], "private_key": b64(private), "server_key": server}, f)
    print("Pronto. Este PC está ligado à sua conta.")


def cota(args):
    print("Veja sua hora de hoje em:", Device().site + "/app/conta")


def fetch(url):
    r = requests.get(url, timeout=600)
    r.raise_for_status()
    return r.content


class Uploads:
    """Envia os checkpoints em segundo plano para não perder tempo de treino."""

    def __init__(self, dev, session_id):
        self.dev, self.sid = dev, session_id
        self.threads, self.segments, self.errors = [], {}, []

    def add(self, seq, blob, step):
        r = self.dev.call("/api/local/upload-url", {"session_id": self.sid, "seq": seq})
        self.segments[seq] = {"seq": seq, "key": r["key"], "sha256": hashlib.sha256(blob).hexdigest(), "step": step}

        def put():
            try:
                put_file(r["url"], blob)
            except requests.RequestException as e:
                self.errors.append(str(e))

        t = threading.Thread(target=put)
        t.start()
        self.threads.append(t)

    def wait(self):
        for t in self.threads:
            t.join()
        if self.errors:
            fail("não consegui enviar um checkpoint: " + self.errors[0])
        return [self.segments[k] for k in sorted(self.segments)]


def treinar(args):
    dev = Device()
    device = engine.pick_device()
    if args.cpu:
        device = "cpu"
    print(f"Thinking Train {VERSION} em {torch.cuda.get_device_name(0) if device == 'cuda' else 'CPU'}")
    s = dev.call("/api/local/session", {"arch_id": args.arch, "dataset_slug": args.dataset, "batch": args.lote, "lr": args.lr, "trainer_version": VERSION, "trainer_hash": code_hash()})
    cfg, seed, batch, lr = s["arch"]["config"], s["seed"], s["batch"], s["lr"]
    unit = media.unit_of(cfg["modality"])
    dtype = s["dataset"]["dtype"]

    if s["init"]:
        print("Continuando do seu último modelo conferido...")
        blob = fetch(s["init"]["url"])
        if hashlib.sha256(blob).hexdigest() != s["init"]["sha256"]:
            fail("o modelo baixado está corrompido")
        with tempfile.TemporaryDirectory() as tmp:
            p = pathlib.Path(tmp) / "init.safetensors"
            p.write_bytes(blob)
            model, opt, _ = engine.load_state(p, cfg, device, lr)
    else:
        model = engine.build(cfg, seed, device)
        opt = engine.make_optimizer(model, lr)
    model.train()

    uploads = Uploads(dev, s["session_id"])
    lease, step, head, last_log = s["lease"], 0, "0" * 64, []
    stopping = False
    cache = {}
    while True:
        if lease.get("done"):
            fail(lease["reason"])
        t = dev.ticket(lease)
        if t["sid"] != s["session_id"] or t["prev"] != head:
            fail("o ticket não continua este treino")
        # O fim do ticket é medido pelo relógio interno (monotônico), que não muda se mexerem na hora do PC.
        deadline = time.monotonic() + lease["seconds"] - 4
        data = []
        for part in lease["shards"]:
            if part["index"] not in cache:
                cache = dict(list(cache.items())[-3:])
                cache[part["index"]] = D.to_tokens(D.decrypt(fetch(part["url"]), bytes.fromhex(part["key"])), dtype)
            data.append(cache[part["index"]])
        data = np.concatenate(data)

        last_log, segment_start, loss, digest = [], step, None, None
        try:
            while time.monotonic() < deadline and step - segment_start < s["max_steps_per_lease"]:
                block, digest = engine.batch_for(data, seed, step, batch, cfg["context"], unit)
                loss = engine.train_step(model, opt, block, device, engine.lr_at(step, lr), dropout_seed=seed + step)
                step += 1
                if not np.isfinite(loss):
                    fail("o treino divergiu. Tente --lr menor.")
                if step % s["log_every"] == 0:
                    head = append(last_log, head, step, loss, model, digest)
                    print(f"  passo {step}  {loss:.3f} bits/token  faltam {max(0, int(deadline - time.monotonic()))} s deste ticket")
        except KeyboardInterrupt:
            print("\nParando e salvando...")
            stopping = True
        except torch.cuda.OutOfMemoryError:
            fail("o modelo não coube na placa. Use --lote menor.")
        if step > segment_start and (not last_log or last_log[-1]["step"] != step):
            head = append(last_log, head, step, loss, model, digest)
        blob = engine.state_bytes(model, opt, step)

        renewed = None
        if not stopping and (not args.tickets or lease["seq"] + 1 < args.tickets):
            # Renova primeiro (o prazo é curto) e envia o checkpoint depois.
            renewed = dev.call("/api/local/lease", {"session_id": s["session_id"], "seq": lease["seq"] + 1, "log": last_log})
        uploads.add(lease["seq"], blob, step)
        if renewed is None or renewed.get("done"):
            if renewed:
                print(renewed["reason"])
            break
        lease = renewed

    print("Enviando o modelo...")
    segments = uploads.wait()
    res = dev.call("/api/local/checkpoint", {"session_id": s["session_id"], "final_log": last_log, "segments": segments})
    (HOME / "modelos").mkdir(exist_ok=True)
    out = HOME / "modelos" / f"{args.arch}.safetensors"
    out.write_bytes(blob)
    print(res["message"])
    print("Cópia no seu PC:", out)


def append(entries, head, step, loss, model, digest):
    e = {"step": step, "loss": round(float(loss), 6), "weights": engine.weights_hash(model), "batch": digest, "prev": head}
    entries.append(e)
    return entry_hash(e)


def main():
    ap = argparse.ArgumentParser(prog="thinking-train")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("parear", help="liga este PC à sua conta")
    p.add_argument("--site", required=True)
    p.add_argument("--codigo", required=True)
    p.set_defaults(fn=parear)
    t = sub.add_parser("treinar", help="treina um modelo seu")
    t.add_argument("--arch", required=True)
    t.add_argument("--dataset", required=True)
    t.add_argument("--lote", type=int, default=16)
    t.add_argument("--lr", type=float, default=3e-3)
    t.add_argument("--cpu", action="store_true")
    t.add_argument("--tickets", type=int, default=0, help="parar depois de N tickets de 5 minutos")
    t.set_defaults(fn=treinar)
    sub.add_parser("cota", help="onde ver sua hora de hoje").set_defaults(fn=cota)
    sub.add_parser("versao", help="impressão digital do app").set_defaults(fn=lambda a: print(VERSION, code_hash()))
    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
