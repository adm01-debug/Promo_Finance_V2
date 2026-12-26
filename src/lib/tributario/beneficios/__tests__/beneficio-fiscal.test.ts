import { describe, expect, it } from 'vitest';

import {
  FILTROS_PADRAO,
  beneficioVigente,
  dataEncerramento,
  filtrarBeneficios,
  formatarPercentualBeneficio,
  formularioDe,
  formularioVazio,
  normalizarBeneficio,
  podeEncerrar,
  validarBeneficioForm,
  type BeneficioFormValues,
  type ErrosBeneficioForm,
  type ResultadoBeneficioForm,
} from '../beneficio-fiscal';

const base: BeneficioFormValues = {
  codigo: ' SP-CRED-01 ',
  nome: 'Crédito presumido SP',
  uf: 'SP',
  tipo: 'CREDITO_PRESUMIDO',
  descricao: '',
  percentual: '7,5',
  criterios: '',
  base_legal: ' RICMS/SP ',
  vigente_de: '2026-01-01',
  vigente_ate: '',
};

const com = (p: Partial<BeneficioFormValues>) => validarBeneficioForm({ ...base, ...p });
const errosDe = (r: ResultadoBeneficioForm): ErrosBeneficioForm => ('erros' in r ? r.erros : {});

describe('validarBeneficioForm', () => {
  it('aceita, normaliza e converte percentual (0 a 100) para fração', () => {
    expect(com({})).toEqual({
      ok: true,
      valor: {
        codigo: 'SP-CRED-01',
        nome: 'Crédito presumido SP',
        uf: 'SP',
        tipo: 'CREDITO_PRESUMIDO',
        descricao: null,
        percentual: 0.075,
        criterios: {},
        base_legal: 'RICMS/SP',
        vigente_de: '2026-01-01',
        vigente_ate: null,
      },
    });
  });

  it('percentual vazio vira null', () => {
    const r = com({ percentual: '' });
    expect(r.ok && r.valor.percentual).toBeNull();
  });

  it('exige a UF: benefício sem UF não aparece em nenhuma consulta', () => {
    expect(errosDe(com({ uf: '' })).uf).toBe('Selecione a UF.');
  });

  it('rejeita percentual fora de 0 a 100 e não numérico', () => {
    for (const p of ['-1', '100,01', 'abc']) {
      const r = com({ percentual: p });
      expect(r.ok).toBe(false);
      expect(errosDe(r).percentual).toBe('O percentual deve estar entre 0 e 100.');
    }
    expect(com({ percentual: '100' }).ok).toBe(true);
    expect(com({ percentual: '0' }).ok).toBe(true);
  });

  it('exige código, nome e tipo do enum, e UF válida', () => {
    const r = com({ codigo: ' ', nome: '', tipo: 'XPTO', uf: 'ZZ' });
    expect(r.ok).toBe(false);
    const erros = errosDe(r);
    expect(erros.codigo).toMatch(/Informe o código/);
    expect(erros.nome).toMatch(/Informe o nome/);
    expect(erros.tipo).toBe('Selecione o tipo.');
    expect(erros.uf).toBe('Selecione a UF.');
  });

  it('valida a vigência (fim >= início, início obrigatório)', () => {
    const antes = com({ vigente_ate: '2025-12-31' });
    expect(errosDe(antes).vigente_ate).toMatch(/anterior ao início/);
    expect(com({ vigente_ate: '2026-01-01' }).ok).toBe(true);
    const semInicio = com({ vigente_de: '' });
    expect(errosDe(semInicio).vigente_de).toMatch(/início da vigência/);
  });

  it('critérios: aceita objeto JSON, rejeita inválido, array e primitivo', () => {
    const ok = com({ criterios: '{"setor":"X"}' });
    expect(ok.ok && ok.valor.criterios).toEqual({ setor: 'X' });
    for (const c of ['{x', '[1]', '"a"', '3']) {
      const r = com({ criterios: c });
      expect(errosDe(r).criterios).toMatch(/objeto JSON/);
    }
  });
});

describe('vigência', () => {
  it('beneficioVigente / podeEncerrar / dataEncerramento', () => {
    const b = { vigente_de: '2026-01-01', vigente_ate: null };
    expect(beneficioVigente(b, '2026-06-01')).toBe(true);
    expect(beneficioVigente({ ...b, vigente_ate: '2026-05-31' }, '2026-06-01')).toBe(false);
    expect(beneficioVigente({ ...b, vigente_de: '2027-01-01' }, '2026-06-01')).toBe(false);
    expect(podeEncerrar({ vigente_ate: null }, '2026-06-01')).toBe(true);
    expect(podeEncerrar({ vigente_ate: '2026-06-01' }, '2026-06-01')).toBe(false);
    expect(dataEncerramento('2027-01-01', '2026-06-01')).toBe('2027-01-01');
    expect(dataEncerramento('2026-01-01', '2026-06-01')).toBe('2026-06-01');
  });
});

describe('formulário e formatação', () => {
  it('formularioVazio usa hoje como início; formularioDe reconverte fração em %', () => {
    expect(formularioVazio('2026-12-07').vigente_de).toBe('2026-12-07');
    const f = formularioDe(
      normalizarBeneficio({
        id: 'a',
        codigo: 'C',
        nome: 'N',
        uf: 'SP',
        tipo: 'ISENCAO',
        percentual: '0.075',
        criterios: { a: 1 },
        vigente_de: '2026-01-01',
      })
    );
    expect(f.percentual).toBe('7.5');
    expect(f.criterios).toContain('"a": 1');
    expect(f.vigente_ate).toBe('');
  });

  it('formatarPercentualBeneficio', () => {
    expect(formatarPercentualBeneficio(0.075)).toBe('7,5%');
    expect(formatarPercentualBeneficio(1)).toBe('100%');
    expect(formatarPercentualBeneficio(null)).toBe('—');
  });
});

describe('filtrarBeneficios', () => {
  const mk = (o: Record<string, unknown>) =>
    normalizarBeneficio({
      id: String(o.codigo),
      nome: 'Benefício',
      tipo: 'ISENCAO',
      vigente_de: '2026-01-01',
      ...o,
    });
  const itens = [
    mk({ codigo: 'SP-1', uf: 'SP', nome: 'Crédito paulista', base_legal: 'Decreto 1' }),
    mk({ codigo: 'MG-1', uf: 'MG', tipo: 'DIFERIMENTO', vigente_ate: '2026-02-01' }),
    mk({ codigo: 'NAC-1', uf: null }),
  ];

  it('filtra por UF, sem UF, tipo, situação e busca sem acento', () => {
    const cod = (f: Partial<typeof FILTROS_PADRAO>) =>
      filtrarBeneficios(itens, { ...FILTROS_PADRAO, ...f }, '2026-06-01').map((b) => b.codigo);
    expect(cod({})).toEqual(['SP-1', 'MG-1', 'NAC-1']);
    expect(cod({ uf: 'SP' })).toEqual(['SP-1']);
    expect(cod({ uf: 'SEM_UF' })).toEqual(['NAC-1']);
    expect(cod({ tipo: 'DIFERIMENTO' })).toEqual(['MG-1']);
    expect(cod({ situacao: 'vigentes' })).toEqual(['SP-1', 'NAC-1']);
    expect(cod({ situacao: 'encerrados' })).toEqual(['MG-1']);
    expect(cod({ busca: 'CREDITO PAULISTA' })).toEqual(['SP-1']);
    expect(cod({ busca: 'decreto' })).toEqual(['SP-1']);
  });
});
