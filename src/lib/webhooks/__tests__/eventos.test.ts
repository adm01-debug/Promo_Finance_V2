import { describe, expect, it } from 'vitest';
import {
  MASCARA,
  atualizacaoDeProcessamento,
  condicoesDoFiltro,
  formatarPayload,
  mascararPayload,
  situacaoDoEvento,
  tiposDistintos,
} from '../eventos';

describe('condicoesDoFiltro', () => {
  it('sem filtro não restringe nada', () => {
    expect(condicoesDoFiltro({ tipo: 'todos', situacao: 'todos' })).toEqual({});
  });
  it('traduz tipo e situação', () => {
    expect(condicoesDoFiltro({ tipo: 'payment_overdue', situacao: 'pendentes' })).toEqual({
      tipo: 'payment_overdue',
      processed: false,
    });
    expect(condicoesDoFiltro({ tipo: 'todos', situacao: 'processados' })).toEqual({
      processed: true,
    });
    expect(condicoesDoFiltro({ tipo: 'todos', situacao: 'com_erro' })).toEqual({ comErro: true });
  });
});

describe('situacaoDoEvento', () => {
  it('classifica pelo processed e pelo erro', () => {
    expect(situacaoDoEvento({ processed: true, error_message: null })).toBe('processado');
    expect(situacaoDoEvento({ processed: false, error_message: null })).toBe('pendente');
    expect(situacaoDoEvento({ processed: null, error_message: null })).toBe('pendente');
    expect(situacaoDoEvento({ processed: false, error_message: 'falhou' })).toBe('com_erro');
    // processado depois do erro: o erro antigo não deve virar "com erro"
    expect(situacaoDoEvento({ processed: true, error_message: 'falhou' })).toBe('processado');
  });
});

describe('tiposDistintos', () => {
  it('ordena e remove repetidos', () => {
    expect(tiposDistintos([{ event_type: 'b' }, { event_type: 'a' }, { event_type: 'b' }])).toEqual(
      ['a', 'b']
    );
  });
});

describe('mascararPayload / formatarPayload', () => {
  it('mascara chaves sensíveis em qualquer nível, sem mutar o original', () => {
    const original = {
      payment_id: 'pay_1',
      auth: { access_token: 'abc', nested: [{ apiKey: 'k', ok: 1 }] },
      Authorization: 'Bearer x',
    };
    const copia = mascararPayload(original) as typeof original;
    expect(copia.auth.access_token).toBe(MASCARA);
    expect((copia.auth.nested[0] as Record<string, unknown>).apiKey).toBe(MASCARA);
    expect((copia.auth.nested[0] as Record<string, unknown>).ok).toBe(1);
    expect(copia.Authorization).toBe(MASCARA);
    expect(copia.payment_id).toBe('pay_1');
    expect(original.auth.access_token).toBe('abc');
  });

  it('formata com indentação e corta payload grande', () => {
    expect(formatarPayload({ value: 1500 })).toBe('{\n  "value": 1500\n}');
    const cortado = formatarPayload({ texto: 'x'.repeat(100) }, 30);
    expect(cortado).toMatch(/… \(cortado\)$/);
    expect(formatarPayload(undefined)).toBe('null');
  });

  it('não quebra com estrutura circular', () => {
    const a: Record<string, unknown> = {};
    a.self = a;
    expect(() => formatarPayload(a)).not.toThrow();
  });
});

describe('atualizacaoDeProcessamento', () => {
  const agora = new Date('2026-12-09T12:00:00Z');
  it('processar grava processed, data e limpa o erro', () => {
    expect(atualizacaoDeProcessamento('processar', agora)).toEqual({
      processed: true,
      processed_at: '2026-12-09T12:00:00.000Z',
      error_message: null,
    });
  });
  it('reabrir volta a pendente', () => {
    expect(atualizacaoDeProcessamento('reabrir', agora)).toEqual({
      processed: false,
      processed_at: null,
      error_message: null,
    });
  });
});
