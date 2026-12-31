import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { montarAlertaPreditivo, montarRecomendacaoMeta, montarScoreHistorico } from './payload.ts';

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

Deno.test('alerta preditivo: só colunas da tabela e o tipo que a tela procura', () => {
  const linha = montarAlertaPreditivo(
    'emp-1',
    { tipo: 'inadimplencia_provavel', titulo: 'Atraso', impacto_estimado: 900, prioridade: 'alta' },
    'an-1'
  );
  assertEquals(Object.keys(linha).sort(), [
    'data_prevista',
    'descricao',
    'empresa_id',
    'metadata',
    'probabilidade',
    'status',
    'tipo',
    'titulo',
    'valor_estimado',
  ]);
  assertEquals([linha.tipo, linha.valor_estimado], ['inadimplencia', 900]);
  assertEquals(linha.metadata.prioridade, 'alta');
});

Deno.test('recomendação de meta: título e descrição preenchidos', () => {
  const linha = montarRecomendacaoMeta('emp-1', {
    tipo_meta: 'despesa',
    valor_sugerido: 1500,
    justificativa: 'Gasto acima da média',
  });
  assertEquals(Object.keys(linha).sort(), ['descricao', 'empresa_id', 'tipo', 'titulo']);
  assertEquals(linha.titulo.startsWith('Meta de despesa sugerida: R$'), true);
});
