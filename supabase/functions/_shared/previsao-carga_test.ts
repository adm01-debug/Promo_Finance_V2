import { assertEquals } from 'jsr:@std/assert@1';
import { projetarCargaTributaria } from './previsao-carga.ts';

const HISTORICO_ESTAVEL = [
  { receita_bruta: 100000, valor_impostos: 12000 },
  { receita_bruta: 100000, valor_impostos: 12000 },
  { receita_bruta: 100000, valor_impostos: 12000 },
];

Deno.test('projecao: usa a carga efetiva real do historico, nao uma constante', () => {
  const projecao = projetarCargaTributaria(HISTORICO_ESTAVEL);
  assertEquals(projecao.origem, 'dados_reais');
  assertEquals(projecao.carga_efetiva_pct, 12);
  assertEquals(projecao.base_mensal, 12000);
  assertEquals(projecao.previsao_base.length, 6);
});

Deno.test('projecao: meses futuros repetem a carga atual, sem sazonalidade nem tendencia', () => {
  const projecao = projetarCargaTributaria(HISTORICO_ESTAVEL);
  for (const mes of projecao.previsao_base) {
    assertEquals(mes.total_tributos, projecao.base_mensal);
  }
  assertEquals(
    projecao.previsao_base.map((m) => m.mes_offset),
    [1, 2, 3, 4, 5, 6],
  );
});

Deno.test('projecao: nao rateia CBS/IBS/IS nem declara confianca (dado nao existe)', () => {
  const projecao = projetarCargaTributaria(HISTORICO_ESTAVEL);
  for (const mes of projecao.previsao_base) {
    assertEquals(mes.cbs, 0);
    assertEquals(mes.ibs, 0);
    assertEquals(mes.imposto_seletivo, 0);
    assertEquals(mes.confianca_pct, 0);
  }
});

Deno.test('projecao: sem dispersao no historico, cenarios coincidem com a base', () => {
  const projecao = projetarCargaTributaria(HISTORICO_ESTAVEL);
  const total = projecao.base_mensal * 6;
  assertEquals(projecao.cenario_conservador_total, total);
  assertEquals(projecao.cenario_agressivo_total, total);
  assertEquals(projecao.dispersao_mensal, 0);
});

Deno.test('projecao: cenarios seguem o desvio-padrao observado da carga mensal', () => {
  const projecao = projetarCargaTributaria([
    { receita_bruta: 100000, valor_impostos: 10000 },
    { receita_bruta: 100000, valor_impostos: 20000 },
  ]);
  // carga efetiva 15% sobre receita media 100k => base 15k; desvio-padrao = 5k
  assertEquals(projecao.base_mensal, 15000);
  assertEquals(projecao.dispersao_mensal, 5000);
  assertEquals(projecao.cenario_conservador_total, 120000);
  assertEquals(projecao.cenario_agressivo_total, 60000);
});

Deno.test('projecao: historico vazio devolve sem_historico e nenhum numero', () => {
  const projecao = projetarCargaTributaria([]);
  assertEquals(projecao.origem, 'sem_historico');
  assertEquals(projecao.previsao_base, []);
  assertEquals(projecao.cenario_conservador_total, 0);
  assertEquals(projecao.cenario_agressivo_total, 0);
  assertEquals(projecao.base_mensal, 0);
});

Deno.test('projecao: tributo zerado no historico nao vira projecao de 33%', () => {
  const projecao = projetarCargaTributaria([
    { receita_bruta: 86000, valor_impostos: 0 },
    { receita_bruta: 86000, valor_impostos: 0 },
  ]);
  assertEquals(projecao.origem, 'sem_historico');
  assertEquals(projecao.carga_efetiva_pct, null);
  assertEquals(projecao.previsao_base, []);
  assertEquals(projecao.base_mensal, 0);
});

Deno.test('projecao: receita zerada nao gera base artificial', () => {
  const projecao = projetarCargaTributaria([{ receita_bruta: 0, valor_impostos: 0 }]);
  assertEquals(projecao.origem, 'sem_historico');
  assertEquals(projecao.base_mensal, 0);
});

Deno.test('projecao: resumo com dados reais cita carga efetiva e nao promete economia', () => {
  const projecao = projetarCargaTributaria(HISTORICO_ESTAVEL);
  assertEquals(projecao.resumo_executivo.includes('12.0%'), true);
  assertEquals(projecao.resumo_executivo.includes('nao aplica tendencia'), true);
  assertEquals(/economia/i.test(projecao.resumo_executivo), false);
});

Deno.test('projecao: resumo sem historico explica o que falta registrar', () => {
  const projecao = projetarCargaTributaria([{ receita_bruta: 86000, valor_impostos: 0 }]);
  assertEquals(projecao.resumo_executivo.includes('valor_impostos'), true);
  assertEquals(/R\$/.test(projecao.resumo_executivo), false);
});