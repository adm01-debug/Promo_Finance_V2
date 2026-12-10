import { describe, expect, it } from 'vitest';
import type { CustomFieldDefinition } from '@/hooks/useCustomFields';
import { opcoesDoCampo, validarValorCampo, validarValoresCampos } from '../custom-field-values';

function def(parcial: Partial<CustomFieldDefinition>): CustomFieldDefinition {
  return {
    id: 'd1',
    entity_type: 'clientes',
    name: 'campo',
    field_type: 'text',
    label: 'Campo',
    placeholder: null,
    options: null,
    required: false,
    active: true,
    empresa_id: 'e1',
    created_at: '2026-01-01',
    ...parcial,
  };
}

describe('validarValorCampo', () => {
  it('vazio opcional vira null; vazio obrigatório é erro', () => {
    expect(validarValorCampo(def({}), '   ')).toEqual({ ok: true, value: null });
    expect(validarValorCampo(def({ required: true }), '')).toEqual({
      ok: false,
      message: 'Campo obrigatório',
    });
  });

  it('texto aceita até 500 caracteres e apara espaços', () => {
    expect(validarValorCampo(def({}), '  abc ')).toEqual({ ok: true, value: 'abc' });
    expect(validarValorCampo(def({}), 'x'.repeat(501)).ok).toBe(false);
  });

  it('número aceita vírgula decimal e rejeita lixo', () => {
    const d = def({ field_type: 'number' });
    expect(validarValorCampo(d, '12,5')).toEqual({ ok: true, value: '12.5' });
    expect(validarValorCampo(d, '-3')).toEqual({ ok: true, value: '-3' });
    expect(validarValorCampo(d, '12abc').ok).toBe(false);
    expect(validarValorCampo(d, '1e5').ok).toBe(false);
  });

  it('data exige ISO real', () => {
    const d = def({ field_type: 'date' });
    expect(validarValorCampo(d, '2026-02-28')).toEqual({ ok: true, value: '2026-02-28' });
    expect(validarValorCampo(d, '2026-02-30').ok).toBe(false);
    expect(validarValorCampo(d, '28/02/2026').ok).toBe(false);
  });

  it('select só aceita opção definida (ignora opções vazias da definição)', () => {
    const d = def({ field_type: 'select', options: ['A', ' B ', ''] });
    expect(opcoesDoCampo(d)).toEqual(['A', 'B']);
    expect(validarValorCampo(d, 'B')).toEqual({ ok: true, value: 'B' });
    expect(validarValorCampo(d, 'C').ok).toBe(false);
  });

  it('boolean só aceita true/false', () => {
    const d = def({ field_type: 'boolean' });
    expect(validarValorCampo(d, 'true')).toEqual({ ok: true, value: 'true' });
    expect(validarValorCampo(d, 'sim').ok).toBe(false);
  });
});

describe('validarValoresCampos', () => {
  it('devolve erros por id e valores normalizados dos válidos', () => {
    const a = def({ id: 'a', required: true });
    const b = def({ id: 'b', field_type: 'number' });
    const r = validarValoresCampos([a, b], { a: '', b: '1,5' });
    expect(r.erros).toEqual({ a: 'Campo obrigatório' });
    expect(r.valores).toEqual({ b: '1.5' });
  });
});
