import { describe, expect, it } from 'vitest';
import { empresaSchema } from '../empresa-form-model';

const erroDoCnpj = (cnpj: string) => {
  const r = empresaSchema.safeParse({ cnpj, razao_social: 'Empresa Teste', ativo: true });
  return r.success ? null : (r.error.flatten().fieldErrors.cnpj?.at(-1) ?? null);
};

describe('CNPJ no cadastro de empresa (E029)', () => {
  it('aceita CNPJ válido, com ou sem máscara, e o alfanumérico', () => {
    expect(erroDoCnpj('11.222.333/0001-81')).toBeNull();
    expect(erroDoCnpj('11222333000181')).toBeNull();
    expect(erroDoCnpj('12.ABC.345/01DE-35')).toBeNull();
  });

  it('recusa dígito verificador errado', () => {
    expect(erroDoCnpj('11.222.333/0001-82')).toBe('CNPJ inválido');
    expect(erroDoCnpj('12.ABC.345/01DE-36')).toBe('CNPJ inválido');
  });

  it('recusa CPF, que com máscara também tem 14 caracteres', () => {
    expect(erroDoCnpj('529.982.247-25')).toBe('CNPJ inválido');
  });
});
