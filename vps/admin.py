"""Comandos de administração, rodados na VPS:  sh vps/admin.sh <comando>

  promover EMAIL    torna a conta administradora
  senha EMAIL       cria uma senha nova para a conta
  worker NOME       cria um worker (ex.: uma segunda VPS) e mostra o token
"""
import hashlib
import os
import secrets
import subprocess
import sys
import unicodedata


def psql(sql, **values):
    args = ["psql", os.environ["DATABASE_URL"], "-v", "ON_ERROR_STOP=1", "-qAt"]
    for k, v in values.items():
        args += ["-v", f"{k}={v}"]
    # Valores entram como variáveis do psql (:'nome'), nunca colados no texto do SQL.
    return subprocess.run(args, input=sql, text=True, capture_output=True, check=True).stdout.strip()


def hash_password(pw):
    salt = secrets.token_bytes(16)
    key = hashlib.scrypt(unicodedata.normalize("NFKC", pw).encode(), salt=salt, n=16384, r=8, p=1, dklen=64)
    return f"scrypt${salt.hex()}${key.hex()}"


def main():
    cmd, arg = (sys.argv[1:] + [None, None])[:2]
    if cmd == "promover" and arg:
        out = psql("update users set role = 'admin' where email = lower(:'email') returning handle;", email=arg)
        print(f"@{out} agora é admin" if out else "Conta não encontrada. Crie a conta no site primeiro.")
    elif cmd == "senha" and arg:
        pw = secrets.token_urlsafe(12)
        out = psql("update users set password_hash = :'h' where email = lower(:'email') returning id;", h=hash_password(pw), email=arg)
        if out:
            psql("delete from sessions where user_id = :'id';", id=out)
        print(f"Senha nova: {pw}" if out else "Conta não encontrada.")
    elif cmd == "worker" and arg:
        token = "thw_" + secrets.token_urlsafe(32)
        psql("insert into workers (name, token_hash) values (:'name', :'h') on conflict (name) do update set token_hash = excluded.token_hash, enabled = true;",
             name=arg, h=hashlib.sha256(token.encode()).hexdigest())
        print(token)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
