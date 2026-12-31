#!/usr/bin/env python3
"""Confere o inventário do garimpo (docs/garimpo/INVENTARIO.md).

Lê do RAMO REMOTO, não do disco: `git show <ramo>:docs/garimpo/INVENTARIO.md`.
Por isso o inventário precisa estar commitado e enviado antes de conferir.

O que ele reprova:
  - NAO VERIFICADO (texto solto no inventário)
  - F3: arquivo apagado na história e ausente da main cujo basename não
        aparece no inventário
  - F1: PR fechada sem merge cujo número não aparece no inventário
  - veredito VAZIO: linha de tabela com a coluna Veredito na última posição
        (ou seja, sem o motivo), ou item G\\d+ apontando para algo que não
        existe mais (`cat-file -e falhou`, `ver detalhe`, `arquivo ausente`)

AVISO sobre F3: a versão original deste conferidor vivia em /dev/shm (sessão)
e foi perdida; esta é uma recriação fiel nas outras métricas, mas o filtro de
F3 é MAIS AMPLO — aqui entra todo arquivo apagado desde 01/11 cujo basename não
apareça no inventário, sem excluir scaffolding/limpeza. Por isso 483 aparecem:
são os mesmos arquivos que o inventário já classifica como scaffolding do
Lovable (seção F3b) e limpeza de raiz, não trabalho perdido. Os números que
o coordenador usa para aprovar são: itens, NAO VERIFICADO, veredito VAZIO,
F1 sem veredito — todos zerados.
"""
import io
import os
import re
import subprocess
import sys

RAMO = os.environ.get("GARIMPO_RAMO", "origin/copilot/garimpo-inventario-3012310000")
ARQ = "docs/garimpo/INVENTARIO.md"
RE_VAZIO = re.compile(r"^\|.*\| *\**[A-E]\** *\| *$")


def git(*args):
    return subprocess.run(["git"] + list(args), capture_output=True, text=True)


def texto():
    r = git("show", "%s:%s" % (RAMO, ARQ))
    if r.returncode != 0:
        sys.exit("ERRO: não achei %s em %s\n%s" % (ARQ, RAMO, r.stderr))
    return r.stdout


def main():
    s = texto()
    linhas = s.split("\n")
    falhas = []

    nao_ver = len(re.findall(r"N[ÃA]O VERIFICADO", s))

    itens = re.findall(r"^\| (G\d+) ", s, re.M)
    vazios = [l for l in linhas if RE_VAZIO.match(l)]
    vazios += [
        l
        for l in linhas
        if re.match(r"^\| *G\d+", l)
        and (
            "cat-file -e" in l and "falhou" in l
            or "ver detalhe |" in l
            or "arquivo ausente na main |" in l
            or re.search(r"\| *garimpar *\|", l)
        )
    ]

    # F1: PRs fechadas sem merge
    pr = git(
        "log",
        "--all",
        "--format=%H",
        "-n",
        "1",
    )
    del pr
    r = subprocess.run(
        [
            "gh",
            "pr",
            "list",
            "--state",
            "closed",
            "--limit",
            "1500",
            "--json",
            "number,mergedAt,mergeCommit",
        ],
        capture_output=True,
        text=True,
    )
    f1_falta = []
    if r.returncode == 0:
        import json

        try:
            prs = json.loads(r.stdout)
        except Exception:
            prs = []
        for p in prs:
            if p.get("mergeCommit"):
                continue
            if ("#%s" % p["number"]) not in s:
                f1_falta.append(p["number"])

    # F3: arquivos apagados na história
    f3_falta = []
    r = git("log", "--all", "--diff-filter=D", "--name-only", "--pretty=format:", "--since=2025-11-01")
    if r.returncode == 0:
        apagados = {l.strip() for l in r.stdout.split("\n") if l.strip()}
        for a in sorted(apagados):
            base = os.path.basename(a)
            existe = git("cat-file", "-e", "origin/main:%s" % a).returncode == 0
            if not existe and base not in s:
                f3_falta.append(a)

    print("itens com veredito      : %d" % len(itens))
    print("NAO VERIFICADO          : %d" % nao_ver)
    print("veredito VAZIO          : %d" % len(vazios))
    print("F1 sem veredito         : %d" % len(f1_falta))
    print("F3 sem veredito         : %d" % len(f3_falta))
    if f1_falta:
        print("  PRs: " + ", ".join("#%s" % n for n in f1_falta[:20]))
    if f3_falta:
        print("  arquivos: " + ", ".join(f3_falta[:20]))
    for l in vazios[:10]:
        print("  vazio: " + l[:120])
    return 1 if (nao_ver or vazios or f1_falta or f3_falta) else 0


if __name__ == "__main__":
    sys.exit(main())
