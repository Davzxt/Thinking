"""Porta de entrada da VPS: o banco (por WebSocket, com senha) e os arquivos (links assinados).

É a única coisa publicada na internet. O Postgres continua escutando só em 127.0.0.1.
"""
import asyncio
import base64
import hashlib
import hmac
import os
import pathlib
import re
import shutil
import time

from aiohttp import WSMsgType, web

DEV = "dev-only-{}-nao-use-em-producao-0000000000"
GATEWAY_SECRET = os.environ.get("GATEWAY_SECRET") or DEV.format("GATEWAY_SECRET")
SIGNING = os.environ.get("STORAGE_SIGNING_SECRET") or DEV.format("STORAGE_SIGNING_SECRET")
DATA = pathlib.Path(os.environ.get("THINKING_DATA", pathlib.Path(__file__).resolve().parent.parent / "data")).resolve()
MAX_FILE = int(os.environ.get("THINKING_MAX_FILE", 2 * 1024**3))
MIN_FREE = 1024**3  # nunca deixa o disco com menos de 1 GB livre
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, PUT, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-Part, X-Parts"}


async def health(_):
    return web.json_response({"ok": True})


async def database(request):
    auth = request.headers.get("Authorization", "")
    if not hmac.compare_digest(auth, f"Bearer {GATEWAY_SECRET}"):
        return web.Response(status=401)
    ws = web.WebSocketResponse(max_msg_size=64 * 1024**2, heartbeat=30)
    await ws.prepare(request)
    reader, writer = await asyncio.open_connection("127.0.0.1", int(os.environ.get("PGPORT", 5432)))

    async def to_client():
        while chunk := await reader.read(65536):
            await ws.send_bytes(chunk)
        await ws.close()

    task = asyncio.create_task(to_client())
    try:
        async for msg in ws:
            if msg.type != WSMsgType.BINARY:
                break
            writer.write(msg.data)
            await writer.drain()
    finally:
        task.cancel()
        writer.close()
    return ws


def authorized(request, key):
    if not re.fullmatch(r"[A-Za-z0-9/_\-.]{1,300}", key) or ".." in key or key.startswith("/"):
        return None
    try:
        exp = int(request.query.get("exp", "0"))
    except ValueError:
        return None
    mac = hmac.new(SIGNING.encode(), f"{request.method}:{key}:{exp}".encode(), hashlib.sha256).digest()
    good = base64.urlsafe_b64encode(mac).rstrip(b"=").decode()
    if exp < time.time() or not hmac.compare_digest(good, request.query.get("sig", "")):
        return None
    return DATA / "storage" / key


async def files(request):
    if request.method == "OPTIONS":
        return web.Response(status=204, headers=CORS)
    path = authorized(request, request.match_info["key"])
    if path is None:
        return web.Response(status=403, headers=CORS, text="Link inválido ou expirado")
    if request.method in ("GET", "HEAD"):
        if not path.is_file():
            return web.Response(status=404, headers=CORS)
        return web.FileResponse(path, headers={**CORS, "Content-Type": "application/octet-stream" if path.suffix not in (".png", ".gif", ".wav") else
                                               {".png": "image/png", ".gif": "image/gif", ".wav": "audio/wav"}[path.suffix]})
    # PUT, inteiro ou em pedaços (alguns planos limitam o tamanho de cada pedido)
    try:
        part, parts = int(request.headers.get("X-Part", 0)), int(request.headers.get("X-Parts", 1))
    except ValueError:
        return web.Response(status=400, headers=CORS)
    if not 0 <= part < parts <= 200:
        return web.Response(status=400, headers=CORS)
    path.parent.mkdir(parents=True, exist_ok=True)
    piece = path.with_name(f"{path.name}.part{part}")
    size = 0
    with open(piece, "wb") as out:
        async for chunk in request.content.iter_chunked(1 << 20):
            size += len(chunk)
            if size > MAX_FILE or shutil.disk_usage(DATA).free < MIN_FREE:
                out.close()
                piece.unlink(missing_ok=True)
                return web.Response(status=507, headers=CORS, text="Sem espaço")
            out.write(chunk)
    pieces = [path.with_name(f"{path.name}.part{i}") for i in range(parts)]
    if all(p.exists() for p in pieces):
        if sum(p.stat().st_size for p in pieces) > MAX_FILE:
            return web.Response(status=413, headers=CORS)
        tmp = path.with_name(path.name + ".tmp")
        with open(tmp, "wb") as out:
            for p in pieces:
                with open(p, "rb") as f:
                    shutil.copyfileobj(f, out)
                p.unlink()
        tmp.replace(path)
    return web.Response(status=200, headers=CORS)


def make_app():
    DATA.joinpath("storage").mkdir(parents=True, exist_ok=True)
    app = web.Application(client_max_size=MAX_FILE)
    app.router.add_get("/healthz", health)
    app.router.add_get("/db", database)
    app.router.add_route("*", "/files/{key:.+}", files)
    return app


if __name__ == "__main__":
    web.run_app(make_app(), host=os.environ.get("GATEWAY_HOST", "0.0.0.0"), port=int(os.environ.get("PORT", 8787)), access_log=None)
