import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  hojeIso,
  normalizarReferencia,
  normalizarCodigoCnae,
  buscarUfs,
  buscarAliquotasInterestaduais,
  buscarFaixasSimples,
  buscarCnaes,
  buscarCnaePorCodigo,
  buscarNcms,
  buscarItensListaIss,
} from '../repositorio';

type Resposta = { data: unknown; error: unknown };

const respostas = new Map<string, Resposta>();

/** Cadeia de query builder que ignora select/order e resolve na resposta da tabela. */
function chain(tabela: string) {
  const resposta = respostas.get(tabela) ?? { data: [], error: null };
  const obj: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'eq', 'in']) {
    obj[m] = vi.fn(() => obj);
  }
  obj.then = (r: (v: Resposta) => unknown) => Promise.resolve(resposta).then(r);
  return obj;
}

const from = vi.fn((tabela: string) => chain(tabela));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (t: string) => from(t) } }));

function responder(tabela: string, data: unknown, error: unknown = null) {
  respostas.set(tabela, { data, error });
}

beforeEach(() => {
  respostas.clear();
  from.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('hojeIso e normalizarReferencia', () => {
  it('hojeIso devolve a data local em ISO', () => {
    expect(hojeIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('entrada vazia, nula ou indefinida cai em hoje', () => {
    const hoje = hojeIso();
    expect(normalizarReferencia(undefined)).toBe(hoje);
    expect(normalizarReferencia(null)).toBe(hoje);
    expect(normalizarReferencia('')).toBe(hoje);
  });

  it('ISO válido passa intacto, com espaços em volta aparados', () => {
    expect(normalizarReferencia('2026-03-15')).toBe('2026-03-15');
    expect(normalizarReferencia('  2026-03-15  ')).toBe('2026-03-15');
  });

  it('Date válida vira ISO e Invalid Date cai em hoje', () => {
    expect(normalizarReferencia(new Date('2026-07-04T10:00:00'))).toBe('2026-07-04');
    expect(normalizarReferencia(new Date('nada'))).toBe(hojeIso());
  });

  it('texto que o Date entende é convertido; o resto cai em hoje', () => {
    expect(normalizarReferencia('2026-07-04T23:00:00')).toBe('2026-07-04');
    expect(normalizarReferencia('quinta-feira')).toBe(hojeIso());
    expect(normalizarReferencia('15/03/2026')).toBe(hojeIso());
  });
});

describe('normalizarCodigoCnae', () => {
  it('mantém só os dígitos', () => {
    expect(normalizarCodigoCnae('32.99-0/99')).toBe('3299099');
    expect(normalizarCodigoCnae('3299099')).toBe('3299099');
    expect(normalizarCodigoCnae(' 47.81-4/00 ')).toBe('4781400');
  });

  it('entrada vazia ou nula devolve string vazia', () => {
    expect(normalizarCodigoCnae('')).toBe('');
    expect(normalizarCodigoCnae(null as unknown as string)).toBe('');
    expect(normalizarCodigoCnae('abc')).toBe('');
  });
});

describe('buscarUfs', () => {
  it('converte alíquotas para número e aplica a vigência', async () => {
    responder('ufs', [
      {
        sigla: 'SP',
        nome: 'São Paulo',
        codigo_ibge: 35,
        regiao: 'SE',
        aliquota_interna_padrao: '18.00',
        possui_fcp: false,
        aliquota_fcp: '0',
        exige_antecipacao: false,
        difal_base_dupla: false,
        vigente_de: '2020-01-01',
        vigente_ate: null,
      },
      {
        sigla: 'RJ',
        nome: 'Rio de Janeiro',
        codigo_ibge: 33,
        regiao: 'SE',
        aliquota_interna_padrao: '20.00',
        possui_fcp: true,
        aliquota_fcp: '2.00',
        exige_antecipacao: false,
        difal_base_dupla: false,
        vigente_de: '2020-01-01',
        vigente_ate: '2024-12-31',
      },
    ]);

    const ufs = await buscarUfs('2026-01-01');
    expect(from).toHaveBeenCalledWith('ufs');
    expect(ufs.map((u) => u.sigla)).toEqual(['SP']);
    expect(ufs[0].aliquota_interna_padrao).toBe(18);
    expect(ufs[0].aliquota_fcp).toBe(0);
  });

  it('inclui o registro cuja vigência termina exatamente na referência', async () => {
    responder('ufs', [
      {
        sigla: 'MG',
        aliquota_interna_padrao: '18',
        aliquota_fcp: '0',
        vigente_de: '2026-01-01',
        vigente_ate: '2026-06-30',
      },
    ]);
    expect(await buscarUfs('2026-06-30')).toHaveLength(1);
    expect(await buscarUfs('2026-07-01')).toHaveLength(0);
    expect(await buscarUfs('2025-12-31')).toHaveLength(0);
  });

  it('data nula do banco devolve lista vazia sem explodir', async () => {
    responder('ufs', null);
    expect(await buscarUfs('2026-01-01')).toEqual([]);
  });

  it('propaga o erro do banco', async () => {
    responder('ufs', null, { message: 'permission denied' });
    await expect(buscarUfs()).rejects.toEqual({ message: 'permission denied' });
  });
});

describe('buscarAliquotasInterestaduais', () => {
  it('normaliza as duas alíquotas e recorta pela vigência', async () => {
    responder('aliquotas_interestaduais', [
      {
        uf_origem: 'SP',
        uf_destino: 'RJ',
        aliquota: '12.00',
        aliquota_importado: '4.00',
        vigente_de: '2020-01-01',
        vigente_ate: null,
      },
      {
        uf_origem: 'SP',
        uf_destino: 'MG',
        aliquota: '12.00',
        aliquota_importado: '4.00',
        vigente_de: '2030-01-01',
        vigente_ate: null,
      },
    ]);
    const r = await buscarAliquotasInterestaduais('2026-01-01');
    expect(r).toHaveLength(1);
    expect(r[0].aliquota).toBe(12);
    expect(r[0].aliquota_importado).toBe(4);
  });

  it('propaga erro', async () => {
    responder('aliquotas_interestaduais', null, { message: 'erro' });
    await expect(buscarAliquotasInterestaduais()).rejects.toEqual({ message: 'erro' });
  });
});

describe('buscarFaixasSimples', () => {
  it('normaliza os seis campos numéricos e recorta pela vigência', async () => {
    responder('faixas_simples_nacional', [
      {
        anexo: 'I',
        faixa: '1',
        rbt12_de: '0',
        rbt12_ate: '180000',
        aliquota: '4.00',
        parcela_deduzir: '0',
        vigente_de: '2018-01-01',
        vigente_ate: null,
      },
      {
        anexo: 'I',
        faixa: '2',
        rbt12_de: '180000.01',
        rbt12_ate: '360000',
        aliquota: '7.30',
        parcela_deduzir: '5940',
        vigente_de: '2018-01-01',
        vigente_ate: '2019-12-31',
      },
    ]);
    const faixas = await buscarFaixasSimples('2026-01-01');
    expect(faixas).toHaveLength(1);
    expect(faixas[0]).toMatchObject({
      anexo: 'I',
      faixa: 1,
      rbt12_de: 0,
      rbt12_ate: 180000,
      aliquota: 4,
      parcela_deduzir: 0,
    });
  });

  it('propaga erro', async () => {
    responder('faixas_simples_nacional', null, { message: 'x' });
    await expect(buscarFaixasSimples()).rejects.toEqual({ message: 'x' });
  });
});

describe('buscarCnaes e buscarCnaePorCodigo', () => {
  const linhas = [
    {
      codigo: '32.99-0/99',
      descricao: 'Fabricação de produtos diversos',
      anexo_simples: 'III',
      sujeito_fator_r: 1,
      vedado_simples: 0,
      presuncao_irpj: '8.00',
      presuncao_csll: '12.00',
      rat_padrao: '2.00',
      terceiros_padrao: '5.80',
    },
    {
      codigo: '64.10-7/00',
      descricao: 'Banco central',
      anexo_simples: null,
      sujeito_fator_r: false,
      vedado_simples: true,
      presuncao_irpj: '32.00',
      presuncao_csll: '32.00',
      rat_padrao: '1.00',
      terceiros_padrao: '5.80',
    },
  ];

  it('normaliza tipos, gera o código numérico e não filtra por vigência', async () => {
    responder('cnaes', linhas);
    const cnaes = await buscarCnaes();
    expect(cnaes).toHaveLength(2);
    expect(cnaes[0]).toMatchObject({
      codigo: '32.99-0/99',
      codigoNumerico: '3299099',
      anexo_simples: 'III',
      sujeito_fator_r: true,
      vedado_simples: false,
      presuncao_irpj: 8,
      presuncao_csll: 12,
      rat_padrao: 2,
      terceiros_padrao: 5.8,
    });
    expect(cnaes[1].anexo_simples).toBeNull();
    expect(cnaes[1].vedado_simples).toBe(true);
  });

  it('propaga erro', async () => {
    responder('cnaes', null, { message: 'x' });
    await expect(buscarCnaes()).rejects.toEqual({ message: 'x' });
  });

  it('encontra o CNAE em qualquer formatação', async () => {
    responder('cnaes', linhas);
    for (const entrada of ['32.99-0/99', '3299099', '32990-99', ' 32.99.0.99 ']) {
      const c = await buscarCnaePorCodigo(entrada);
      expect(c?.codigo).toBe('32.99-0/99');
    }
  });

  it('devolve null para código vazio, só pontuação ou não catalogado', async () => {
    responder('cnaes', linhas);
    expect(await buscarCnaePorCodigo('')).toBeNull();
    expect(await buscarCnaePorCodigo('--/--')).toBeNull();
    expect(await buscarCnaePorCodigo('99.99-9/99')).toBeNull();
  });

  it('código vazio nem consulta o banco', async () => {
    responder('cnaes', linhas);
    await buscarCnaePorCodigo('');
    expect(from).not.toHaveBeenCalled();
  });
});

describe('buscarNcms', () => {
  it('normaliza números, booleanos e preserva mva nula', async () => {
    responder('ncms', [
      {
        codigo: '22021000',
        descricao: 'Refrigerante',
        aliquota_ipi: '4.00',
        monofasico_pis_cofins: 1,
        sujeito_st: 1,
        mva_padrao: '40.00',
        vigente_de: '2020-01-01',
        vigente_ate: null,
      },
      {
        codigo: '84713012',
        descricao: 'Notebook',
        aliquota_ipi: '0',
        monofasico_pis_cofins: 0,
        sujeito_st: 0,
        mva_padrao: null,
        vigente_de: '2020-01-01',
        vigente_ate: null,
      },
    ]);
    const ncms = await buscarNcms('2026-01-01');
    expect(ncms).toHaveLength(2);
    expect(ncms[0]).toMatchObject({
      aliquota_ipi: 4,
      monofasico_pis_cofins: true,
      sujeito_st: true,
      mva_padrao: 40,
    });
    expect(ncms[1].mva_padrao).toBeNull();
    expect(ncms[1].monofasico_pis_cofins).toBe(false);
  });

  it('exclui NCM revogado antes da referência', async () => {
    responder('ncms', [
      {
        codigo: '1',
        descricao: 'x',
        aliquota_ipi: '0',
        monofasico_pis_cofins: 0,
        sujeito_st: 0,
        mva_padrao: null,
        vigente_de: '2019-01-01',
        vigente_ate: '2020-12-31',
      },
    ]);
    expect(await buscarNcms('2026-01-01')).toHaveLength(0);
  });

  it('propaga erro', async () => {
    responder('ncms', null, { message: 'x' });
    await expect(buscarNcms()).rejects.toEqual({ message: 'x' });
  });
});

describe('buscarItensListaIss', () => {
  it('normaliza faixas e booleano de retenção, recortando a vigência', async () => {
    responder('itens_lista_iss', [
      {
        codigo: '1.01',
        descricao: 'Análise de sistemas',
        retem_no_tomador: 0,
        aliquota_minima: '2.00',
        aliquota_maxima: '5.00',
        vigente_de: '2003-08-01',
        vigente_ate: null,
      },
      {
        codigo: '99.99',
        descricao: 'Revogado',
        retem_no_tomador: 1,
        aliquota_minima: '2',
        aliquota_maxima: '5',
        vigente_de: '2003-08-01',
        vigente_ate: '2010-01-01',
      },
    ]);
    const itens = await buscarItensListaIss('2026-01-01');
    expect(itens.map((i) => i.codigo)).toEqual(['1.01']);
    expect(itens[0]).toMatchObject({
      retem_no_tomador: false,
      aliquota_minima: 2,
      aliquota_maxima: 5,
    });
  });

  it('propaga erro', async () => {
    responder('itens_lista_iss', null, { message: 'x' });
    await expect(buscarItensListaIss()).rejects.toEqual({ message: 'x' });
  });
});
