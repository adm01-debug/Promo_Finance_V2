import { describe, it, expect } from 'vitest';
import { ordenarEmpresas, type UserEmpresaLink } from '../useUserEmpresas';

const v = (id: string, cnpj: string, extra: Partial<UserEmpresaLink> = {}, ativo = true) =>
  ({
    id,
    empresa_id: id,
    role: 'admin',
    is_default: false,
    provisioned_via: 'manual',
    ativo: true,
    empresa: { id, razao_social: id, nome_fantasia: null, cnpj, ativo },
    ...extra,
  }) as UserEmpresaLink;
const ordem = (...l: UserEmpresaLink[]) => ordenarEmpresas(l).map((e) => e.empresa_id);

describe('ordenarEmpresas', () => {
  const teste = v('teste', '00000000000100', { is_default: true });
  const brasil = v('brasil', '36.835.552/0001-67');
  const outra = v('outra', '11444777000161');

  it('a empresa real abre antes da de teste, mesmo com a de teste como padrão', () => {
    expect(ordem(teste, brasil)).toEqual(['brasil', 'teste']);
  });

  it('entre reais, vale a padrão e depois o nome', () => {
    expect(ordem(outra, brasil)).toEqual(['brasil', 'outra']);
    expect(ordem(brasil, { ...outra, is_default: true })).toEqual(['outra', 'brasil']);
  });

  it('empresa desativada fica por último', () => {
    expect(ordem(v('fechada', '33000167000101', { is_default: true }, false), teste)).toEqual([
      'teste',
      'fechada',
    ]);
  });

  it('só a de teste: continua sendo ela', () => {
    expect(ordem(teste)).toEqual(['teste']);
  });
});
