import { describe, expect, it } from 'vitest';
import {
  camposDesconhecidos,
  chaveRegra,
  descreverCampos,
  descreverTempo,
  idsRegrasRepetidas,
  normalizarCampos,
  regraAplicavel,
  resolverOrigemRegras,
  validarRegraDuplicidade,
} from '../regras';

describe('normalizarCampos', () => {
  it('remove repetidos e desconhecidos e segue a ordem do catálogo', () => {
    expect(normalizarCampos(['valor', ' fornecedor_id ', 'valor', 'xpto'])).toEqual([
      'fornecedor_id',
      'valor',
    ]);
  });

  it('aceita null/undefined', () => {
    expect(normalizarCampos(null)).toEqual([]);
    expect(normalizarCampos(undefined)).toEqual([]);
  });
});

describe('camposDesconhecidos', () => {
  it('lista só o que o catálogo não conhece', () => {
    expect(camposDesconhecidos(['valor', 'xpto', 'xpto', ''])).toEqual(['xpto']);
  });
});

describe('descreverCampos / descreverTempo', () => {
  it('monta o texto das regras reais de produção', () => {
    expect(descreverCampos(['valor', 'fornecedor_id'])).toBe('Fornecedor + Valor');
    expect(descreverCampos(['cnpj_cpf', 'valor'])).toBe('CNPJ/CPF do fornecedor + Valor');
    expect(descreverCampos([])).toBe('Nenhum campo');
  });

  it('formata minutos em minutos, horas e dias', () => {
    expect(descreverTempo(30)).toBe('30 min');
    expect(descreverTempo(60)).toBe('1 h');
    expect(descreverTempo(90)).toBe('1 h 30 min');
    expect(descreverTempo(1440)).toBe('1 dia');
    expect(descreverTempo(2880)).toBe('2 dias');
    expect(descreverTempo(null)).toBe('Sem janela');
    expect(descreverTempo(0)).toBe('Sem janela');
  });
});

describe('validarRegraDuplicidade', () => {
  it('monta o payload normalizado', () => {
    const r = validarRegraDuplicidade({ campos: ['valor', 'fornecedor_id'], tempoMinutos: '45' });
    expect(r).toEqual({
      ok: true,
      valor: {
        campos_validacao: ['fornecedor_id', 'valor'],
        tempo_bloqueio_minutos: 45,
        ativa: true,
      },
    });
  });

  it('respeita ativa=false', () => {
    const r = validarRegraDuplicidade({ campos: ['valor'], tempoMinutos: 10, ativa: false });
    expect(r.ok && r.valor.ativa).toBe(false);
  });

  it('exige ao menos um campo conhecido', () => {
    const r = validarRegraDuplicidade({ campos: ['xpto'], tempoMinutos: 10 });
    expect(r).toEqual({ ok: false, erros: ['Marque ao menos um campo para comparar.'] });
  });

  it.each(['', 'abc', '1.5', '0', '-3', '43201'])('rejeita tempo inválido %j', (tempo) => {
    const r = validarRegraDuplicidade({ campos: ['valor'], tempoMinutos: tempo });
    expect(r.ok).toBe(false);
  });

  it('aceita os limites 1 e 43200', () => {
    expect(validarRegraDuplicidade({ campos: ['valor'], tempoMinutos: 1 }).ok).toBe(true);
    expect(validarRegraDuplicidade({ campos: ['valor'], tempoMinutos: 43200 }).ok).toBe(true);
  });

  it('acumula os dois erros', () => {
    const r = validarRegraDuplicidade({ campos: [], tempoMinutos: '' });
    expect(r.ok === false && r.erros).toHaveLength(2);
  });
});

describe('idsRegrasRepetidas', () => {
  const base = { ativa: true };
  it('dos 4 registros de produção, as 2 cópias recentes são repetidas', () => {
    const regras = [
      {
        ...base,
        id: 'a1',
        campos_validacao: ['valor', 'fornecedor_id'],
        tempo_bloqueio_minutos: 60,
        created_at: '2026-07-28T19:09:01Z',
      },
      {
        ...base,
        id: 'b1',
        campos_validacao: ['cnpj_cpf', 'valor'],
        tempo_bloqueio_minutos: 30,
        created_at: '2026-07-28T19:09:01Z',
      },
      {
        ...base,
        id: 'a2',
        campos_validacao: ['valor', 'fornecedor_id'],
        tempo_bloqueio_minutos: 60,
        created_at: '2026-07-28T19:16:39Z',
      },
      {
        ...base,
        id: 'b2',
        campos_validacao: ['cnpj_cpf', 'valor'],
        tempo_bloqueio_minutos: 30,
        created_at: '2026-07-28T19:16:39Z',
      },
    ];
    expect(Array.from(idsRegrasRepetidas(regras)).sort()).toEqual(['a2', 'b2']);
  });

  it('mesmos campos com tempo diferente não são repetidos', () => {
    expect(chaveRegra(['valor'], 30)).not.toBe(chaveRegra(['valor'], 60));
    expect(chaveRegra(['valor', 'fornecedor_id'], 30)).toBe(
      chaveRegra(['fornecedor_id', 'valor'], 30)
    );
  });
});

describe('regraAplicavel', () => {
  it('exige ao menos um campo e nenhum desconhecido', () => {
    expect(regraAplicavel(['valor'])).toBe(true);
    expect(regraAplicavel([])).toBe(false);
    expect(regraAplicavel(['valor', 'xpto'])).toBe(false);
  });
});

describe('resolverOrigemRegras', () => {
  const regra = (ativa: boolean | null, campos: string[] = ['valor']) => ({
    id: 'r',
    ativa,
    campos_validacao: campos,
    tempo_bloqueio_minutos: 60,
  });
  const config = {
    versao: 3,
    campos_validacao: ['valor', 'numero_documento'],
    tolerancia_dias: 30,
  };

  it('usa as regras ativas quando existem', () => {
    expect(resolverOrigemRegras([regra(true), regra(false)], config)).toEqual({
      origem: 'regras',
      ativas: 1,
    });
  });

  it('ativa nula conta como ativa (default da coluna é true)', () => {
    expect(resolverOrigemRegras([regra(null)], null)).toEqual({ origem: 'regras', ativas: 1 });
  });

  it('sem regra ativa cai na configuração antiga', () => {
    expect(resolverOrigemRegras([regra(false)], config)).toEqual({
      origem: 'configuracao',
      versao: 3,
      campos: ['valor', 'numero_documento'],
    });
  });

  it('configuração antiga com tolerância 0 (ou negativa) é ignorada pelo banco: vale o padrão', () => {
    expect(resolverOrigemRegras([], { ...config, tolerancia_dias: 0 })).toEqual({
      origem: 'padrao',
    });
    expect(resolverOrigemRegras([regra(false)], { ...config, tolerancia_dias: -1 })).toEqual({
      origem: 'padrao',
    });
  });

  it('regra ativa com qualquer campo desconhecido não conta (o banco a ignora por inteiro)', () => {
    expect(resolverOrigemRegras([regra(true, ['xpto'])], null)).toEqual({ origem: 'padrao' });
    expect(resolverOrigemRegras([regra(true, ['valor', 'xpto'])], null)).toEqual({
      origem: 'padrao',
    });
  });

  it('sem nada, vale o padrão do banco', () => {
    expect(resolverOrigemRegras([], null)).toEqual({ origem: 'padrao' });
    expect(resolverOrigemRegras([], { ...config, campos_validacao: [] })).toEqual({
      origem: 'padrao',
    });
  });
});
