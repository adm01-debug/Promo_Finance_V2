import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { montarScoreHistorico } from './payload.ts';

Deno.test('score historico usa somente colunas que existem na tabela', () => {
  const row = montarScoreHistorico({ empresaId: 'e1', score: 72 });
  assertEquals(Object.keys(row).sort(), ['data_calculo', 'detalhes', 'empresa_id', 'score']);
});

Deno.test('indicadores e resumo vao dentro de detalhes, nao como colunas soltas', () => {
  const row = montarScoreHistorico({
    empresaId: 'e1',
    score: 72,
    indicadores: { liquidez: 0.8 },
    resumoExecutivo: 'Empresa estavel',
  });
  assertEquals(row.detalhes.indicadores, { liquidez: 0.8 } as never);
  assertEquals(row.detalhes.resumo_executivo, 'Empresa estavel');
  assertEquals('indicadores' in row, false);
  assertEquals('observacoes' in row, false);
});

Deno.test('data de calculo e YYYY-MM-DD', () => {
  const row = montarScoreHistorico({ empresaId: 'e1', score: 50, dataCalculo: '2026-12-31' });
  assertEquals(row.data_calculo, '2026-12-31');
  assertEquals(montarScoreHistorico({ empresaId: 'e1', score: 50 }).data_calculo.length, 10);
});
