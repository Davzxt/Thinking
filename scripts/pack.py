"""Gera os .zip que o site oferece para baixar (rode depois de mudar o worker ou o app de treino)."""
import pathlib
import subprocess
import sys
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "web" / "public" / "downloads"
out.mkdir(parents=True, exist_ok=True)
core = sorted(root.glob("core/thinking_core/*.py")) + [root / "core/thinking_core/tok4096.json"]
for name, folder in (("thinking-train", "local-trainer"), ("thinking-worker", "worker")):
    files = core + sorted(f for f in (root / folder).iterdir() if f.is_file())
    with zipfile.ZipFile(out / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(f, f"{name}/{f.relative_to(root).as_posix()}")
    print("gerado", out / f"{name}.zip")
print("ALLOWED_TRAINER_HASHES:")
subprocess.run([sys.executable, root / "local-trainer/thinking_train.py", "versao"], check=False)
