import { assertEquals } from 'jsr:@std/assert@1';
import { calcularDreTributaria, esferaConfiavel } from './dre-tributaria.ts';

Deno.test('dre: tributos vem do valor apurado, nao de aliquotas fixas', () => {
  const dre = calcularDreTributaria({ receitaBruta: 100000, valorImpostos: 11200 });
  assertEquals(dre.receita_bruta, 100000);
  assertEquals(dre.deducoes.total, 11200);
  assertEquals(dre.receita_liquida, 88800);
  assertEquals(dre.carga_tributaria_pct, 11.2);
});

Deno.test(
  'dre: especies ficam zero — faturamento_mensal nao separa CBS/IBS/IS/PIS/COFINS/ICMS/ISS',
  () => {
    const dre = calcularDreTributaria({ receitaBruta: 100000, valorImpostos: 11200 });
    assertEquals(dre.deducoes.cbs, 0);
    assertEquals(dre.deducoes.ibs, 0);
    assertEquals(dre.deducoes.imposto_seletivo, 0);
    assertEquals(dre.deducoes.pis, 0);
    assertEquals(dre.deducoes.cofins, 0);
    assertEquals(dre.deducoes.icms, 0);
    assertEquals(dre.deducoes.iss, 0);
    assertEquals(dre.decomposicao, 'nao_disponivel');
  }
);

Deno.test('dre: lucro e IRPJ/CSLL nao sao inventados — ficam null', () => {
  const dre = calcularDreTributaria({ receitaBruta: 100000, valorImpostos: 11200 });
  assertEquals(dre.custos, null);
  assertEquals(dre.lucro_bruto, null);
  assertEquals(dre.irpj, null);
  assertEquals(dre.csll, null);
  assertEquals(dre.lucro_liquido, null);
  assertEquals(dre.comparativo_regime_otimo, null);
});

Deno.test('dre: usa o split por esfera quando a view concorda com o faturamento', () => {
  const dre = calcularDreTributaria({
    receitaBruta: 100000,
    valorImpostos: 11200,
    esfera: {
      receita_bruta: 100000,
      impostos_federais: 9200,
      impostos_municipais: 2000,
      total_tributos: 11200,
    },
  });
  assertEquals(dre.decomposicao, 'por_esfera');
  assertEquals(dre.tributos_federal, 9200);
  assertEquals(dre.tributos_municipal, 2000);
  assertEquals(dre.deducoes.total, 11200);
});

Deno.test('dre: view divergente e ignorada (receita de outra competencia)', () => {
  const esfera = {
    receita_bruta: 50000,
    impostos_federais: 9200,
    impostos_municipais: 2000,
    total_tributos: 11200,
  };
  assertEquals(esferaConfiavel(esfera, 100000, 11200), false);
  const dre = calcularDreTributaria({ receitaBruta: 100000, valorImpostos: 11200, esfera });
  assertEquals(dre.decomposicao, 'nao_disponivel');
  assertEquals(dre.tributos_federal, 0);
});

Deno.test('dre: view cujo total nao fecha com o apurado e ignorada', () => {
  const dre = calcularDreTributaria({
    receitaBruta: 100000,
    valorImpostos: 11200,
    esfera: {
      receita_bruta: 100000,
      impostos_federais: 9200,
      impostos_municipais: 2000,
      total_tributos: 9000,
    },
  });
  assertEquals(dre.decomposicao, 'nao_disponivel');
  assertEquals(dre.deducoes.total, 11200);
});

Deno.test('dre: federal+municipal que nao fecha com o total da view e ignorado', () => {
  const dre = calcularDreTributaria({
    receitaBruta: 100000,
    valorImpostos: 11200,
    esfera: {
      receita_bruta: 100000,
      impostos_federais: 8000,
      impostos_municipais: 1000,
      total_tributos: 11200,
    },
  });
  assertEquals(dre.decomposicao, 'nao_disponivel');
});

Deno.test('dre: receita sem tributo apurado devolve carga zero e explica na observacao', () => {
  const dre = calcularDreTributaria({ receitaBruta: 100000, valorImpostos: 0 });
  assertEquals(dre.deducoes.total, 0);
  assertEquals(dre.carga_tributaria_pct, 0);
  assertEquals(dre.receita_liquida, 100000);
  assertEquals(dre.observacoes.length >= 2, true);
});
