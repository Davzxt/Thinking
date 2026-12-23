"""Roda comandos presos: sem rede, processos próprios, usuário sem privilégio. Precisa de Linux e root."""
import os, signal, subprocess

UID = 65534  # nobody

def rodar(cmd, pasta, tempo=60, entrada="", mem_mb=4096):
    limites = f"ulimit -v {mem_mb*1024}; ulimit -f {1024*1024}; ulimit -u 256; "
    args = ["unshare", "-m", "-n", "-p", "-i", "-u", "-f", "--mount-proc", "--kill-child",
            "sh", "-c", 'for d in /tmp /var/tmp /dev/shm; do mount -t tmpfs tmpfs $d || exit 97; done; exec "$@"', "-",
            "setpriv", f"--reuid={UID}", f"--regid={UID}", "--clear-groups", "--no-new-privs",
            "env", "-i", "PATH=/usr/local/bin:/usr/bin:/bin", f"HOME={pasta}", "LANG=C.UTF-8",
            "bash", "-c", limites + cmd]
    p = subprocess.Popen(args, cwd=pasta, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                         stderr=subprocess.STDOUT, start_new_session=True)
    try:
        saida, _ = p.communicate(entrada.encode(), timeout=tempo)
        codigo = p.returncode
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL)
        saida, _ = p.communicate()
        codigo = "tempo esgotado"
    return codigo, saida.decode("utf-8", "replace")

def entregar(pasta):
    """Dá a pasta ao usuário da sandbox."""
    for raiz, dirs, arqs in os.walk(pasta):
        for n in [raiz] + [os.path.join(raiz, x) for x in dirs + arqs]:
            os.chown(n, UID, UID, follow_symlinks=False)
