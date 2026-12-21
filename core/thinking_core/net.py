"""Envio de arquivos para a VPS, em pedaços (há planos que limitam cada pedido a 32 MB)."""
import time

import requests

PART = 24 * 1024 * 1024


def put_file(url, blob, tries=4):
    parts = max(1, -(-len(blob) // PART))
    view = memoryview(blob)
    for i in range(parts):
        headers = {"Content-Type": "application/octet-stream", "X-Part": str(i), "X-Parts": str(parts)}
        for attempt in range(tries):
            try:
                requests.put(url, data=bytes(view[i * PART : (i + 1) * PART]), headers=headers, timeout=900).raise_for_status()
                break
            except requests.RequestException:
                if attempt == tries - 1:
                    raise
                time.sleep(2**attempt)
