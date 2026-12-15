import { describe, expect, it } from 'vitest';

import {
  dataEncerramento,
  estaVigente,
  formatarPct,
  formularioDe,
  formularioVazio,
  hojeIso,
  normalizarBenchmark,
  podeEncerrar,
  validarBenchmarkForm,
  type BenchmarkFormValues,
} from '../benchmark-setorial';

const base: BenchmarkFormValues = {
  setor: 'Comércio Varejista',
  cnae_prefix: '47',
  regime: 'lucro_presumido',
  carga_media_pct: '11,3',
  carga_p25_pct: '',
  mediana: '',
  carga_p75_pct: '',
  vigencia_inicio: '2026-01-01',
  vigencia_fim: '',
  fonte: ' IBPT 2024 ',
};

const com = (parcial: Partial<BenchmarkFormValues>) =>
  validarBenchmarkForm({ ...base, ...parcial });

describe('validarBenchmarkForm', () => {
  it('aceita o mínimo (p25/mediana/p75 vazios) e normaliza vírgula, espaços e vazios', () => {
    const r = com({});
    expect(r).toEqual({
      ok: true,
      valor: {
        setor: 'Comércio Varejista',
        cnae_prefix: '47',
        regime: 'lucro_presumido',
        carga_media_pct: 11.3,
        carga_p25_pct: null,
        mediana: null,
        carga_p75_pct: null,
        vigencia_inicio: '2026-01-01',
        vigencia_fim: null,
        fonte: 'IBPT 2024',
      },
    });
  });

  it('aceita faixa coerente p25 <= média <= p75', () => {
    const r = com({ carga_p25_pct: '9', mediana: '11', carga_p75_pct: '14' });
    expect(r.ok).toBe(true);
  });

  it('rejeita percentuais fora de 0–100 e não numéricos', () => {
    expect(com({ carga_media_pct: '100,5' })).toMatchObject({ ok: false });
    expect(com({ carga_media_pct: '-1' })).toMatchObject({ ok: false });
    expect(com({ carga_p25_pct: 'abc' })).toMatchObject({
      ok: false,
      erros: { carga_p25_pct: 'O P25 deve estar entre 0 e 100.' },
    });
    expect(com({ carga_media_pct: '' })).toMatchObject({
      ok: false,
      erros: { carga_media_pct: 'Informe a carga média (%).' },
    });
  });

  it('aceita os extremos 0 e 100', () => {
    expect(com({ carga_media_pct: '0' }).ok).toBe(true);
    expect(com({ carga_media_pct: '100' }).ok).toBe(true);
  });

  it('rejeita p25 > p75, média fora da faixa e mediana fora da faixa', () => {
    expect(com({ carga_p25_pct: '15', carga_p75_pct: '10' })).toMatchObject({
      ok: false,
      erros: { carga_p75_pct: 'O P75 deve ser maior ou igual ao P25.' },
    });
    expect(com({ carga_p25_pct: '12' })).toMatchObject({
      ok: false,
      erros: { carga_media_pct: 'A média deve ser maior ou igual ao P25.' },
    });
    expect(com({ carga_p75_pct: '10' })).toMatchObject({
      ok: false,
      erros: { carga_media_pct: 'A média deve ser menor ou igual ao P75.' },
    });
    expect(com({ carga_p25_pct: '9', mediana: '8' })).toMatchObject({
      ok: false,
      erros: { mediana: 'A mediana deve ser maior ou igual ao P25.' },
    });
    expect(com({ carga_p75_pct: '12', mediana: '13' })).toMatchObject({
      ok: false,
      erros: { mediana: 'A mediana deve ser menor ou igual ao P75.' },
    });
  });

  it('rejeita fim de vigência anterior ao início e aceita igual', () => {
    expect(com({ vigencia_fim: '2025-12-31' })).toMatchObject({
      ok: false,
      erros: { vigencia_fim: 'O fim da vigência não pode ser anterior ao início.' },
    });
    expect(com({ vigencia_fim: '2026-01-01' })).toMatchObject({
      ok: true,
      valor: { vigencia_fim: '2026-01-01' },
    });
  });

  it('rejeita CNAE inválido, regime ausente/desconhecido, setor curto e início vazio', () => {
    expect(com({ cnae_prefix: '4' })).toMatchObject({ ok: false });
    expect(com({ cnae_prefix: '47-1' })).toMatchObject({ ok: false });
    expect(com({ cnae_prefix: '12345678' })).toMatchObject({ ok: false });
    expect(com({ regime: '' })).toMatchObject({
      ok: false,
      erros: { regime: 'Selecione o regime.' },
    });
    expect(com({ regime: 'outro' })).toMatchObject({ ok: false });
    expect(com({ setor: ' a ' })).toMatchObject({ ok: false });
    expect(com({ setor: 'x'.repeat(161) })).toMatchObject({ ok: false });
    expect(com({ vigencia_inicio: '' })).toMatchObject({ ok: false });
  });
});

describe('vigência', () => {
  it('hojeIso usa a data local', () => {
    expect(hojeIso(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07');
  });

  it('estaVigente: começou e não terminou', () => {
    expect(estaVigente({ vigencia_inicio: '2026-01-01', vigencia_fim: null }, '2026-12-07')).toBe(
      true
    );
    expect(estaVigente({ vigencia_inicio: '2027-01-01', vigencia_fim: null }, '2026-12-07')).toBe(
      false
    );
    expect(
      estaVigente({ vigencia_inicio: '2026-01-01', vigencia_fim: '2026-12-07' }, '2026-12-07')
    ).toBe(true);
    expect(
      estaVigente({ vigencia_inicio: '2026-01-01', vigencia_fim: '2026-12-06' }, '2026-12-07')
    ).toBe(false);
  });

  it('dataEncerramento nunca fica antes do início; podeEncerrar só se ainda em aberto', () => {
    expect(dataEncerramento('2026-01-01', '2026-12-07')).toBe('2026-12-07');
    expect(dataEncerramento('2027-03-01', '2026-12-07')).toBe('2027-03-01');
    expect(podeEncerrar({ vigencia_fim: null }, '2026-12-07')).toBe(true);
    expect(podeEncerrar({ vigencia_fim: '2027-01-01' }, '2026-12-07')).toBe(true);
    expect(podeEncerrar({ vigencia_fim: '2026-12-07' }, '2026-12-07')).toBe(false);
  });
});

describe('mapeamento', () => {
  it('formularioVazio inicia a vigência na data informada', () => {
    expect(formularioVazio('2026-12-07')).toMatchObject({
      vigencia_inicio: '2026-12-07',
      regime: '',
    });
  });

  it('normalizarBenchmark converte numeric em string para number e preserva nulos', () => {
    const b = normalizarBenchmark({
      id: 'x',
      setor: 'S',
      cnae_prefix: '10',
      regime: 'lucro_real',
      carga_media_pct: '16.200',
      carga_p25_pct: null,
      mediana: '15',
      carga_p75_pct: undefined,
      vigencia_inicio: '2026-01-01',
      vigencia_fim: null,
      fonte: null,
    });
    expect(b).toMatchObject({
      carga_media_pct: 16.2,
      carga_p25_pct: null,
      mediana: 15,
      carga_p75_pct: null,
    });
    expect(formularioDe(b)).toMatchObject({
      carga_media_pct: '16.2',
      carga_p25_pct: '',
      mediana: '15',
      fonte: '',
    });
  });

  it('formatarPct usa PT-BR e travessão para ausente', () => {
    expect(formatarPct(13.5)).toBe('13,5%');
    expect(formatarPct(null)).toBe('—');
  });
});
