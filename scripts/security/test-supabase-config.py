#!/usr/bin/env python3
"""Valida a sintaxe e contratos críticos do supabase/config.toml.

Exit 0 = íntegro; 1 = TOML inválido ou contrato violado.
Testes: python3 scripts/security/test_gates_shell.py
"""

from pathlib import Path
import re
import sys
import tomllib


ROOT = Path(__file__).resolve().parents[2]
CONFIG = ROOT / "supabase" / "config.toml"
BASELINE = ROOT / "scripts" / "security" / "verify-jwt-justificativa.baseline"
INTERNAL_AUTH_FUNCTIONS = (
    "ci-security-gate-log",
    "n8n-callback",
    "notify-performance-alert",
)


_DESLIGA = re.compile(r"verify_jwt\s*=\s*false")


def sem_justificativa() -> list[str]:
    """Funcoes com verify_jwt = false e sem comentario justificando.

    Aceita comentario de justificativa logo antes do header `[functions.<nome>]`
    ou dentro do bloco, antes da linha `verify_jwt = false`. tomllib descarta
    comentarios, por isso a leitura aqui e linha a linha.
    """
    linhas = _linhas()
    if linhas is None:
        return []
    return [nome for nome, trecho in _blocos_de_funcoes(linhas) if not _justificado(trecho)]


_HEADER = re.compile(r"\[functions\.([^\]]+)\]")
_JUSTIFICA = "verify_jwt=false:"
_POLITICA = re.compile(r"#[ \t]*(verify_jwt\s*=\s*true|false:)")


def _blocos_de_funcoes(linhas: list[str]) -> list[tuple[str, list[str]]]:
    """Cada bloco e a lista de linhas relevantes do header ate o proximo header.

    Comentarios soltos antes do header justificam o bloco, desde que nao
    pertencam ao bloco anterior (linha em branco separa os dois). Comentarios
    de topo emendados ao header (`# verify_jwt=true ...`, `# false: ...`)
    descrevem a politica geral e nao contam como justificativa.
    """
    blocos: list[tuple[str, list[str]]] = []
    anterior: list[str] = []
    soltos: list[str] = []
    atual: tuple[str, list[str]] | None = None
    for bruta in linhas:
        texto = bruta.strip()
        if not texto:
            # Linha em branco separa o comentario solto do proximo header.
            soltos = []
            continue
        if texto.startswith("#"):
            soltos.append(texto)
            continue
        header = _HEADER.fullmatch(texto)
        if header is not None:
            if atual is not None:
                blocos.append(atual)
            # Header emendado a comentario de politica geral nao justifica nada.
            if soltos and _POLITICA.match(soltos[0]):
                soltos = []
            atual = (header.group(1), soltos)
        elif atual is not None:
            atual[1].append(texto)
            soltos = []
    if atual is not None:
        blocos.append(atual)
    return blocos


def _justificado(trecho: list[str]) -> bool:
    """Trecho sem `verify_jwt = false` conta como justificado (nada a cobrar)."""
    indice = next((i for i, linha in enumerate(trecho) if _DESLIGA.match(linha)), None)
    if indice is None:
        return True
    return any(linha.startswith("#") and _JUSTIFICA in linha.lower() for linha in trecho[:indice])


def _baseline() -> set[str] | None:
    """Nomes registrados como pendentes de justificativa (um por linha)."""
    try:
        texto = BASELINE.read_text(encoding="utf-8")
    except OSError:
        return None
    return {linha.strip() for linha in texto.splitlines() if linha.strip() and not linha.startswith("#")}


def _linhas() -> list[str] | None:
    try:
        return CONFIG.read_text(encoding="utf-8").splitlines()
    except OSError:
        return None


def main() -> int:
    try:
        with CONFIG.open("rb") as config_file:
            config = tomllib.load(config_file)
    except (OSError, tomllib.TOMLDecodeError) as error:
        print(f"Falha: {CONFIG} não é um TOML válido: {error}", file=sys.stderr)
        return 1

    functions = config.get("functions", {})
    if not isinstance(functions, dict):
        print(f"Falha: 'functions' em {CONFIG} não é uma tabela TOML.", file=sys.stderr)
        return 1

    failures: list[str] = []
    # O deploy (scripts/migrate-functions.sh) recusa a função cujo verify_jwt não
    # seja literalmente true/false; pegar aqui evita descobrir só na hora do deploy.
    for name, block in functions.items():
        value = block.get("verify_jwt") if isinstance(block, dict) else None
        if not isinstance(value, bool):
            failures.append(
                f"functions.{name}.verify_jwt deve ser booleano (true/false); encontrado {value!r}"
            )

    for name in INTERNAL_AUTH_FUNCTIONS:
        block = functions.get(name, {})
        value = block.get("verify_jwt") if isinstance(block, dict) else None
        if value is not False:
            failures.append(
                f"functions.{name}.verify_jwt deve ser false; encontrado {value!r}"
            )

    pendentes = set(sem_justificativa())
    baseline = _baseline()
    if baseline is None:
        failures.append(
            f"baseline ausente ou ilegivel: {BASELINE.relative_to(ROOT)} "
            f"(uma funcao por linha, ordenada)"
        )
    else:
        # Baseline que so encolhe: uma funcao justificada sai da lista, e a lista
        # nunca pode crescer — senao o gate vira depósito e deixa de cobrar.
        for nome in sorted(pendentes - baseline):
            failures.append(
                f"functions.{nome}.verify_jwt = false sem justificativa em comentario "
                f"(formato: # verify_jwt=false: <motivo> - <guard>)"
            )
        if pendentes < baseline:
            failures.append(
                "baseline de verify_jwt desatualizado: remova do baseline as funcoes ja "
                f"justificadas: {', '.join(sorted(baseline - pendentes))}"
            )

    if failures:
        print("Falha: contratos de autenticação interna inválidos:", file=sys.stderr)
        for failure in failures:
            print(f"- {failure}", file=sys.stderr)
        return 1

    # Não bloqueia: sem bloco a plataforma exige JWT (default seguro), mas o deploy
    # em lote aborta (exit 6) enquanto houver função em disco sem bloco.
    functions_dir = ROOT / "supabase" / "functions"
    sem_bloco = sorted(
        index.parent.name
        for index in functions_dir.glob("*/index.ts")
        if index.parent.name != "_shared"
        and not index.parent.name.startswith(".")
        and index.parent.name not in functions
    )
    if sem_bloco:
        print(
            f"Aviso: {len(sem_bloco)} função(ões) em disco sem bloco [functions.<nome>] "
            f"em config.toml: {', '.join(sem_bloco)}",
            file=sys.stderr,
        )

    print("OK: config.toml válido e contratos de autenticação interna preservados.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
