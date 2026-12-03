/**
 * E-117 - excluir só depois de confirmar: a lixeira abre o ConfirmDialog e a
 * mutação/exclusão só roda no "Excluir"/"Desativar"; "Cancelar" não apaga nada.
 * Componentes cujos dados vêm de hooks/lib (mockados aqui).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { deletePix, deleteCategoria, deleteRegraContingencia } = vi.hoisted(() => ({
  deletePix: vi.fn(),
  deleteCategoria: vi.fn(),
  deleteRegraContingencia: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePixTemplates', () => ({
  usePixTemplates: () => ({
    data: [
      {
        id: 'tpl-1',
        nome: 'Aluguel sede',
        favorecido_nome: 'Imobiliária',
        chave_pix: 'a@b.com',
        tipo_chave_pix: 'email',
        cidade: 'SP',
        valor_padrao: 100,
        valor_fixo: true,
        categoria: null,
        tags: [],
        uso_count: 0,
        ultimo_uso: null,
      },
    ],
    isLoading: false,
  }),
  useCreatePixTemplate: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePixTemplate: () => ({ mutate: deletePix, isPending: false }),
  useIncrementTemplateUso: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/hooks/useFinancialData', () => ({ useEmpresas: () => ({ data: [] }) }));

vi.mock('@/hooks/useCategorias', () => ({
  useDeleteCategoria: () => ({ mutate: deleteCategoria, isPending: false }),
}));

vi.mock('@/lib/sefaz-contingency', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/sefaz-contingency')>();
  return { ...real, deleteContingencyRule: deleteRegraContingencia };
});

import { PixTemplates } from '@/components/pix-hub/PixTemplates';
import { CategoriaTable } from '@/components/categorias/CategoriaTable';
import { AutoContingenciaConfig } from '@/components/nfe/AutoContingenciaConfig';
import type { Categoria } from '@/hooks/useCategorias';

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe('confirmação antes de excluir (E-117)', () => {
  it('PixTemplates: lixeira pede confirmação; só exclui ao confirmar', async () => {
    render(<PixTemplates />);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir template Aluguel sede' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Excluir o template "Aluguel sede"?');
    expect(deletePix).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(deletePix).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir template Aluguel sede' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(deletePix).toHaveBeenCalledWith('tpl-1'));
  });

  it('CategoriaTable: "Desativar" do menu pede confirmação antes da mutação', async () => {
    const user = userEvent.setup();
    const categoria = {
      id: 'cat-1',
      nome: 'Marketing',
      tipo: 'despesa',
      ativo: true,
      icone: null,
      cor: null,
    } as unknown as Categoria;
    render(<CategoriaTable categorias={[categoria]} isLoading={false} onEdit={vi.fn()} />);

    // O gatilho do menu é o único botão da linha.
    await user.click(screen.getAllByRole('button')[0]);
    await user.click(await screen.findByRole('menuitem', { name: /Desativar/ }));

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Desativar a categoria "Marketing"?'
    );
    expect(deleteCategoria).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    await waitFor(() => expect(deleteCategoria).toHaveBeenCalledWith('cat-1'));
  });

  it('AutoContingenciaConfig: excluir regra pede confirmação; cancelar mantém a regra', async () => {
    render(<AutoContingenciaConfig />);

    const lixeira = screen.getByRole('button', { name: 'Excluir regra Falhas consecutivas (3x)' });
    fireEvent.click(lixeira);
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Excluir a regra "Falhas consecutivas (3x)"?'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(deleteRegraContingencia).not.toHaveBeenCalled();

    fireEvent.click(lixeira);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(deleteRegraContingencia).toHaveBeenCalledWith('rule_failures_3'));
  });
});
