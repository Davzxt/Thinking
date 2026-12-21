"""Worker da Thinking para VPS: confere os treinos feitos nos PCs e gera respostas. Não treina para ninguém.

Só faz conexões de SAÍDA para o site: nenhuma porta é aberta na máquina.
Configuração: arquivo worker.config.json ao lado deste script (veja os exemplos) e a variável
THINKING_WORKER_TOKEN (nunca escreva o token no código).
"""
import datetime
import json
import os
import pathlib
import platform
import sys
import tempfile
import threading
import time
import traceback

import numpy as np
import requests
import torch

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "core"))

from thinking_core import data as D  # noqa: E402
from thinking_core import engine, media  # noqa: E402
from thinking_core.net import put_file  # noqa: E402
from thinking_core.verify import verify  # noqa: E402

DEFAULTS = {
    "site": "http://localhost:3000",
    "max_params": 30_000_000,  # maior modelo que este worker aceita
    "verify_steps": 3000,  # passos refeitos por trecho; acima disso a conferência é parcial
    "cpu_threads": None,
    "poll_seconds": 15,
}


def load_config():
    path = pathlib.Path(os.environ.get("THINKING_WORKER_CONFIG", HERE / "worker.config.json"))
    cfg = dict(DEFAULTS)
    if path.exists():
        cfg.update(json.loads(path.read_text(encoding="utf-8-sig")))
    cfg["site"] = os.environ.get("THINKING_URL", cfg["site"]).rstrip("/")
    return cfg


def log(*a):
    print(datetime.datetime.now().strftime("%H:%M:%S"), *a, flush=True)


class Cancelled(Exception):
    pass


class Api:
    def __init__(self, cfg, token):
        self.base = cfg["site"]
        self.s = requests.Session()
        self.s.headers["Authorization"] = f"Bearer {token}"

    def post(self, path, body):
        r = self.s.post(self.base + path, json=body, timeout=60)
        if not r.ok:
            raise RuntimeError(f"{path}: {r.status_code} {r.text[:300]}")
        return r.json()


def download(url, dest=None, tries=4):
    for i in range(tries):
        try:
            with requests.get(url, stream=True, timeout=120) as r:
                r.raise_for_status()
                if dest is None:
                    return r.content
                with open(dest, "wb") as f:
                    for chunk in r.iter_content(1 << 20):
                        f.write(chunk)
                return dest
        except requests.RequestException:
            if i == tries - 1:
                raise
            time.sleep(2**i)


def fetch_tokens(part, dtype):
    return D.to_tokens(D.decrypt(download(part["url"]), bytes.fromhex(part["key"])), dtype)


class Heartbeat:
    """Avisa o site que o trabalho está vivo e envia as métricas, sem parar o treino."""

    def __init__(self, api, job_id):
        self.api, self.job_id = api, job_id
        self.progress, self.metrics = 0.0, []
        self.cancel = False
        self.lock = threading.Lock()
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self._run, daemon=True)

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, *exc):
        self.stop.set()
        self.thread.join(timeout=70)
        self._send()

    def _send(self):
        with self.lock:
            metrics, self.metrics = self.metrics[:500], self.metrics[500:]
        try:
            r = self.api.post(f"/api/worker/jobs/{self.job_id}/heartbeat", {"progress": min(max(self.progress, 0), 1), "metrics": metrics})
            self.cancel = self.cancel or r.get("cancel", False)
        except Exception as e:  # sem internet por um instante: tenta de novo depois
            log("aviso: sem sinal para o site:", e)
            with self.lock:
                self.metrics = metrics + self.metrics

    def _run(self):
        while not self.stop.wait(8):
            self._send()

    def add(self, progress, **metric):
        self.progress = progress
        if metric:
            with self.lock:
                self.metrics.append(metric)

    def check(self):
        if self.cancel:
            raise Cancelled()


def infer_job(job, cfg, device, hb, tmp):
    arch, p = job["arch"]["config"], job["params"]
    path = download(job["checkpoint"]["url"], tmp / "model.safetensors")
    if engine.file_sha256(path) != job["checkpoint"]["sha256"]:
        raise RuntimeError("o checkpoint baixado está corrompido")
    model, _, _ = engine.load_state(path, arch, device)
    modality = arch["modality"]
    if "media_upload" not in job:
        prompt = D.encode_prompt(arch, p.get("prompt", ""))
        out = engine.generate(model, prompt, p["max_tokens"], device, arch["context"], p["temperature"], p["top_p"])
        return {"text": D.decode_text(arch, out)}
    n = 1024 if modality in ("image", "video") else max(p["max_tokens"], 4000)
    start = [0] if modality in ("image", "video") else [128]
    out = engine.generate(model, start, n, device, arch["context"], p["temperature"], p["top_p"])
    put_file(job["media_upload"]["url"], media.encode_output(modality, out))
    return {"media_key": job["media_upload"]["key"]}


def verify_job(job, cfg, device, hb, tmp):
    arch, p, ds = job["arch"]["config"], job["params"], job["dataset"]
    m = ds["manifest"]
    paths = [download(u, tmp / f"seg-{i}.safetensors") for i, u in enumerate(job["segment_urls"])]
    init = download(job["init_url"], tmp / "init.safetensors") if job.get("init_url") else None
    shards = {x["index"]: fetch_tokens(x, m["dtype"]) for x in ds["train"]}
    ok, reason, model = verify(
        arch, p, paths, init, lambda k: np.concatenate([shards[i] for i in p["shards"][k]]), device,
        samples=2, budget=cfg["verify_steps"], on_progress=lambda f: (hb.add(f * 0.9), hb.check()),
    )
    if not ok:
        return {"verified": False, "reason": reason}
    test = fetch_tokens(ds["test"], m["dtype"])
    score = engine.evaluate(model, test, m["test_units"], device, arch["context"], batch=4, unit=media.unit_of(arch["modality"]))
    return {"verified": True, "test_score": score, "reason": reason}


def run_job(api, job, cfg, device):
    log(f"trabalho {job['id']}: {job['kind']}")
    status, result, error = "done", {}, None
    with Heartbeat(api, job["id"]) as hb, tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        try:
            if job["kind"] == "infer":
                result = infer_job(job, cfg, device, hb, tmp)
            elif job["kind"] == "verify":
                result = verify_job(job, cfg, device, hb, tmp)
            else:
                raise RuntimeError(f"tipo de trabalho não suportado: {job['kind']}")
        except Cancelled:
            log("trabalho cancelado")
            return
        except torch.cuda.OutOfMemoryError:
            status, error = "failed", "O modelo não coube na memória."
        except Exception as e:
            traceback.print_exc()
            status, error = "failed", str(e)[:1000]
    body = {"status": status, "result": result}
    if error:
        body["error"] = error
    api.post(f"/api/worker/jobs/{job['id']}/complete", body)
    log("concluído" if status == "done" else f"falhou: {error}")


def lower_priority():
    try:
        if platform.system() == "Windows":
            import ctypes

            k = ctypes.windll.kernel32
            k.GetCurrentProcess.restype = ctypes.c_void_p
            k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x4000)  # abaixo do normal
        else:
            os.nice(10)
    except Exception:
        pass


def main():
    cfg = load_config()
    token = os.environ.get("THINKING_WORKER_TOKEN")
    if not token:
        sys.exit("Defina a variável THINKING_WORKER_TOKEN (gerada com: npm run worker:create).")
    lower_priority()
    device = engine.pick_device()
    if cfg["cpu_threads"]:
        torch.set_num_threads(int(cfg["cpu_threads"]))
    info = {"device": device, "os": platform.system(), "cpus": os.cpu_count(), "max_params": cfg["max_params"]}
    api = Api(cfg, token)
    log("worker ligado:", info, "->", cfg["site"])
    pause_file = HERE / "PAUSAR"
    once = "--once" in sys.argv
    while True:
        job = None
        try:
            if pause_file.exists():
                time.sleep(60)
                continue
            job = api.post("/api/worker/claim", {"capabilities": info})["job"]
            if job:
                run_job(api, job, cfg, device)
        except KeyboardInterrupt:
            break
        except Exception as e:
            log("erro:", e)
            time.sleep(30)
        if once:
            break
        if not job:
            time.sleep(cfg["poll_seconds"])


if __name__ == "__main__":
    main()
