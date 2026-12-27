import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const { mockScope } = vi.hoisted(() => ({ mockScope: vi.fn() }));
vi.mock('@/contexts/useEmpresaScope', () => ({ useEmpresaScope: () => mockScope() }));

import { useEmpresaEmUso } from '../useEmpresaEmUso';

const vinculo = (id: string, nome: string, ativo?: boolean) => ({
  empresa_id: id,
  empresa: { id, razao_social: nome, nome_fantasia: null, cnpj: `cnpj-${id}`, ativo },
});
const usar = (currentEmpresaId: string | null, availableEmpresas: unknown[]) => {
  mockScope.mockReturnValue({
    currentEmpresaId,
    availableEmpresas,
    focusEmpresa: vi.fn(),
    isLoading: false,
  });
  return renderHook(() => useEmpresaEmUso()).result.current;
};

describe('useEmpresaEmUso', () => {
  const brasil = vinculo('b', 'Brasil Marcas', true);
  const promo = vinculo('p', 'Promo Finance Matriz', true);

  it('usa a escolhida, mesmo que outra venha antes na ordem alfabética', () => {
    const r = usar('p', [brasil, promo]);
    expect(r.empresa).toMatchObject({ id: 'p', nome: 'Promo Finance Matriz', cnpj: 'cnpj-p' });
    expect(r.temEscolha).toBe(true);
  });

  it('com mais de uma e nenhuma escolhida, não escolhe pela pessoa', () => {
    expect(usar(null, [brasil, promo]).empresa).toBeNull();
    expect(usar('de-outra-pessoa', [brasil, promo]).empresa).toBeNull();
  });

  it('com uma empresa só, ela é a resposta e nada aparece', () => {
    const r = usar(null, [promo]);
    expect(r.empresa?.id).toBe('p');
    expect(r.temEscolha).toBe(false);
  });

  it('empresa desativada não entra; a que a permissão esconde, sim', () => {
    const r = usar('x', [promo, vinculo('x', 'Desativada', false), vinculo('o', '')]);
    expect(r.opcoes.map((o) => o.nome)).toEqual([
      'Promo Finance Matriz',
      'Empresa sem nome visível',
    ]);
    expect(r.empresa).toBeNull();
  });
});
