/**
 * Gate de órfãos: falha quando um arquivo de `src/` que hoje é alcançável
 * deixa de ser — isto é, quando alguém apaga o último import que o liga ao
 * app, de propósito ou por acidente de merge.
 *
 * Caso que originou o gate: a PR #1101 ligou
 * `src/lib/conciliacao-tributaria.ts` no hook da conciliação tributária; a PR
 * #1206, resgatando uma branch em BEHIND, reescreveu o mesmo hook sem o
 * import. Toda a CI ficou verde e a tela perdeu a detecção de divergência por
 * operação e a conferência do IBS na apuração.
 *
 * `orfaos-conhecidos.json` é uma allowlist do que já estava órfão quando o
 * gate nasceu (kit shadcn, módulos de tipo, duplicatas e fluxos desligados —
 * classificados em `docs/auditoria/ORFAOS_CLASSIFICADOS_2026-12-17.md`).
 * Encolher a lista não quebra o gate: ligar um órfão é o desfecho desejado, e
 * acoplar o gate ao momento exato do merge só criaria falha cruzada entre PRs.
 */
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';

import { listarOrfaos, pontosDeEntrada } from '../orfaos-src';
import conhecidos from '../orfaos-conhecidos.json';

const RAIZ = resolve(__dirname, '../../../..');

describe('gate de órfãos de src/', () => {
  const resultado = listarOrfaos(RAIZ);
  const allowlist = new Set<string>(conhecidos.orfaos);

  it('não deixa nenhum arquivo novo ficar sem consumidor', () => {
    const novos = resultado.orfaos.filter((arquivo) => !allowlist.has(arquivo));
    expect(
      novos,
      novos.length > 0
        ? `Arquivo(s) sem nenhum import a partir das entradas. Religue o consumidor ou, se for intencional, acrescente a ${'`orfaos-conhecidos.json`'} com a justificativa na PR:\n  ${novos.join('\n  ')}`
        : ''
    ).toEqual([]);
  });

  it('enxerga as entradas reais da aplicação', () => {
    const entradas = pontosDeEntrada(RAIZ).map((caminho) => caminho.replace(RAIZ + '/', ''));
    expect(entradas).toContain('src/main.tsx');
    expect(resultado.totalAlcancaveis).toBeGreaterThan(resultado.totalProducao / 2);
  });
});
