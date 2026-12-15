import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buscarAliquotasIssMunicipais,
  buscarProtocolosStNcms,
  buscarProtocolosStUfs,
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

describe('buscarAliquotasIssMunicipais', () => {
  it('extrai o código do item do join e aceita item nulo (alíquota geral)', async () => {
    responder('aliquotas_iss_municipal', [
      {
        codigo_ibge: '3550308',
        municipio: 'São Paulo',
        uf: 'SP',
        aliquota: '2.90',
        vigente_de: '2020-01-01',
        vigente_ate: null,
        base_legal: 'Lei 13.701/03',
        itens_lista_iss: { codigo: '1.01' },
      },
      {
        codigo_ibge: '3304557',
        municipio: 'Rio de Janeiro',
        uf: 'RJ',
        aliquota: '5.00',
        vigente_de: '2020-01-01',
        vigente_ate: null,
        base_legal: null,
        itens_lista_iss: null,
      },
    ]);
    const r = await buscarAliquotasIssMunicipais('2026-01-01');
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ item_codigo: '1.01', aliquota: 2.9, uf: 'SP' });
    expect(r[1].item_codigo).toBeNull();
  });

  it('aceita vigência indefinida nas duas pontas', async () => {
    responder('aliquotas_iss_municipal', [
      {
        codigo_ibge: '1',
        municipio: 'X',
        uf: 'XX',
        aliquota: '3',
        vigente_de: null,
        vigente_ate: undefined,
        base_legal: null,
        itens_lista_iss: null,
      },
    ]);
    expect(await buscarAliquotasIssMunicipais('2026-01-01')).toHaveLength(1);
  });

  it('exclui registro revogado antes da referência', async () => {
    responder('aliquotas_iss_municipal', [
      {
        codigo_ibge: '1',
        municipio: 'X',
        uf: 'XX',
        aliquota: '3',
        vigente_de: '2010-01-01',
        vigente_ate: '2015-12-31',
        base_legal: null,
        itens_lista_iss: null,
      },
    ]);
    expect(await buscarAliquotasIssMunicipais('2026-01-01')).toHaveLength(0);
  });

  it('propaga erro', async () => {
    responder('aliquotas_iss_municipal', null, { message: 'x' });
    await expect(buscarAliquotasIssMunicipais()).rejects.toEqual({ message: 'x' });
  });
});

describe('buscarProtocolosStNcms', () => {
  it('usa a interseção das janelas do vínculo e do protocolo', async () => {
    responder('protocolos_st_ncms', [
      {
        protocolo_id: 'p1',
        ncm_codigo: '22021000',
        mva_original: '40.00',
        cest: '03.007.00',
        vigente_de: '2020-01-01',
        vigente_ate: null,
        protocolos_st: { codigo: 'ICMS 41/2008', vigente_de: '2022-01-01', vigente_ate: null },
      },
    ]);
    const r = await buscarProtocolosStNcms('2026-01-01');
    expect(r).toHaveLength(1);
    // começa na mais tardia das duas datas de início
    expect(r[0].vigente_de).toBe('2022-01-01');
    expect(r[0].vigente_ate).toBeNull();
    expect(r[0]).toMatchObject({ protocolo_codigo: 'ICMS 41/2008', mva_original: 40 });
  });

  it('protocolo denunciado encerra o vínculo na data mais próxima', async () => {
    responder('protocolos_st_ncms', [
      {
        protocolo_id: 'p1',
        ncm_codigo: '1',
        mva_original: null,
        cest: null,
        vigente_de: '2020-01-01',
        vigente_ate: '2030-12-31',
        protocolos_st: { codigo: 'X', vigente_de: '2020-01-01', vigente_ate: '2024-12-31' },
      },
    ]);
    const vigente = await buscarProtocolosStNcms('2024-01-01');
    expect(vigente).toHaveLength(1);
    expect(vigente[0].vigente_ate).toBe('2024-12-31');
    expect(vigente[0].mva_original).toBeNull();

    expect(await buscarProtocolosStNcms('2026-01-01')).toHaveLength(0);
  });

  it('tolera join nulo, caindo nas datas do próprio vínculo', async () => {
    responder('protocolos_st_ncms', [
      {
        protocolo_id: 'p1',
        ncm_codigo: '1',
        mva_original: '10',
        cest: null,
        vigente_de: '2020-01-01',
        vigente_ate: null,
        protocolos_st: null,
      },
    ]);
    const r = await buscarProtocolosStNcms('2026-01-01');
    expect(r[0].protocolo_codigo).toBeNull();
    expect(r[0].vigente_de).toBe('2020-01-01');
  });

  it('propaga erro', async () => {
    responder('protocolos_st_ncms', null, { message: 'x' });
    await expect(buscarProtocolosStNcms()).rejects.toEqual({ message: 'x' });
  });
});

describe('buscarProtocolosStUfs', () => {
  it('normaliza uf e papel, com AMBOS como padrão', async () => {
    responder('protocolos_st_ufs', [
      { protocolo_id: 'p1', uf: 'SP', papel: 'ORIGEM' },
      { protocolo_id: 'p1', uf: 'RJ', papel: null },
    ]);
    const r = await buscarProtocolosStUfs();
    expect(r).toEqual([
      { protocolo_id: 'p1', uf: 'SP', papel: 'ORIGEM' },
      { protocolo_id: 'p1', uf: 'RJ', papel: 'AMBOS' },
    ]);
  });

  it('lista vazia quando o banco devolve null', async () => {
    responder('protocolos_st_ufs', null);
    expect(await buscarProtocolosStUfs()).toEqual([]);
  });

  it('propaga erro', async () => {
    responder('protocolos_st_ufs', null, { message: 'x' });
    await expect(buscarProtocolosStUfs()).rejects.toEqual({ message: 'x' });
  });
});
