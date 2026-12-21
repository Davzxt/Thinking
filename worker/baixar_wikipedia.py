"""Baixa uma parte da Wikipedia (CC BY-SA 4.0) para um .txt, pronto para o prepare_dataset.py.

  pip install pyarrow requests
  python baixar_wikipedia.py --lang pt --saida wiki-pt.txt
"""
import argparse
import tempfile

import pyarrow.parquet as pq
import requests

ap = argparse.ArgumentParser()
ap.add_argument("--lang", default="pt")
ap.add_argument("--saida", required=True)
ap.add_argument("--mb", type=int, default=200, help="tamanho aproximado do texto")
args = ap.parse_args()

api = f"https://huggingface.co/api/datasets/wikimedia/wikipedia/parquet/20231101.{args.lang}/train"
urls = requests.get(api, timeout=60).json()
written = 0
with open(args.saida, "w", encoding="utf-8") as out, tempfile.TemporaryFile() as tmp:
    for url in urls:
        tmp.seek(0)
        tmp.truncate()
        with requests.get(url, stream=True, timeout=120) as r:
            r.raise_for_status()
            for chunk in r.iter_content(1 << 20):
                tmp.write(chunk)
        tmp.seek(0)
        for batch in pq.ParquetFile(tmp).iter_batches(batch_size=500, columns=["text"]):
            for text in batch.column(0).to_pylist():
                if written < args.mb * 1_000_000:
                    out.write(text + "\n\n")
                    written += len(text)
        if written >= args.mb * 1_000_000:
            break
print(f"pronto: {args.saida} ({written / 1e6:.0f} M caracteres)")
