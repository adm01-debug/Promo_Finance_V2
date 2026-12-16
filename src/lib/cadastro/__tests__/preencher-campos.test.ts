import { describe, expect, it, vi } from 'vitest';
import { preencherCamposVazios } from '../preencher-campos';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

function formFake(valores: Record<string, string>): UseFormReturn<FieldValues> {
  const atual = { ...valores };
  return {
    getValues: (campo?: string) => (campo ? atual[campo] : atual),
    setValue: vi.fn((campo: string, valor: string) => {
      atual[campo] = valor;
    }),
  } as unknown as UseFormReturn<FieldValues>;
}

describe('preencherCamposVazios', () => {
  it('preenche só o que está vazio e preserva o digitado', () => {
    const form = formFake({ razao_social: 'NOME DIGITADO', cidade: '' });
    const r = preencherCamposVazios(form, {
      razao_social: 'ACME LTDA',
      cidade: 'SAO PAULO',
      estado: 'SP',
    });
    expect(r.preenchidos).toEqual(['cidade', 'estado']);
    expect(r.mantidos).toEqual(['razao_social']);
    expect(form.setValue).toHaveBeenCalledTimes(2);
    expect(form.getValues('razao_social')).toBe('NOME DIGITADO');
    expect(form.getValues('cidade')).toBe('SAO PAULO');
  });

  it('respeita a lista de campos permitidos do formulário', () => {
    const form = formFake({});
    const r = preencherCamposVazios(form, { razao_social: 'ACME', ramo_atividade: 'Varejo' }, [
      'razao_social',
    ]);
    expect(r.preenchidos).toEqual(['razao_social']);
    expect(form.setValue).toHaveBeenCalledTimes(1);
  });

  it('ignora valor vazio vindo da consulta', () => {
    const form = formFake({});
    const r = preencherCamposVazios(form, { nome_fantasia: '', cidade: undefined });
    expect(r.preenchidos).toEqual([]);
    expect(form.setValue).not.toHaveBeenCalled();
  });

  it('trata espaço em branco como campo vazio', () => {
    const form = formFake({ cidade: '   ' });
    const r = preencherCamposVazios(form, { cidade: 'RECIFE' });
    expect(r.preenchidos).toEqual(['cidade']);
  });
});
