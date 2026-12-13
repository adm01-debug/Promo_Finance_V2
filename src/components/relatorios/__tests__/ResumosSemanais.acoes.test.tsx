import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { RelatoriosResumosSemanais } from '../RelatoriosResumosSemanais';

const { mockUseResumos, mockInvoke, mockAbrirAba, mockToastError, mockToastSuccess } = vi.hoisted(
  () => ({
    mockUseResumos: vi.fn(),
    mockInvoke: vi.fn(),
    mockAbrirAba: vi.fn(),
    mockToastError: vi.fn(),
    mockToastSuccess: vi.fn(),
  })
);

vi.mock('@/hooks/useRelatoriosData', () => ({ useResumosSemanais: mockUseResumos }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));
vi.mock('@/lib/open-external', () => ({ abrirAbaVazia: mockAbrirAba }));
vi.mock('sonner', () => ({ toast: { error: mockToastError, success: mockToastSuccess } }));
vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

const resumo = {
  id: 'r1',
  empresa_id: 'emp-1',
  semana_inicio: '2026-12-01',
  semana_fim: '2026-12-07',
  resumo_md: '# Semana boa\n\nReceita cresceu 12%.',
  kpis: null,
  enviado_em: null,
  created_at: '2026-12-08T10:00:00Z',
};

const abreResumo = async () => {
  mockUseResumos.mockReturnValue({ data: [resumo], isLoading: false });
  render(<RelatoriosResumosSemanais />);
  await userEvent.click(screen.getByText('Resumo Executivo Quantum'));
};

describe('RelatoriosResumosSemanais - ações do resumo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('PDF abre aba com o conteúdo do resumo e manda imprimir', async () => {
    const doc = { write: vi.fn(), close: vi.fn() };
    const aba = { document: doc, focus: vi.fn(), print: vi.fn() };
    mockAbrirAba.mockReturnValue(aba);

    await abreResumo();
    await userEvent.click(screen.getByRole('button', { name: /^pdf$/i }));

    expect(mockAbrirAba).toHaveBeenCalledTimes(1);
    const html = doc.write.mock.calls[0][0] as string;
    expect(html).toContain('Resumo Executivo Semanal');
    expect(html).toContain('Receita cresceu 12%');
    expect(aba.print).toHaveBeenCalled();
  });

  it('PDF sem permissão de pop-up avisa e não imprime', async () => {
    mockAbrirAba.mockReturnValue(null);

    await abreResumo();
    await userEvent.click(screen.getByRole('button', { name: /^pdf$/i }));

    expect(mockToastError).toHaveBeenCalled();
  });

  it('Reenviar chama a edge para a empresa do resumo', async () => {
    mockInvoke.mockResolvedValue({ error: null });

    await abreResumo();
    await userEvent.click(screen.getByRole('button', { name: /reenviar/i }));

    await waitFor(() =>
      expect(mockInvoke).toHaveBeenCalledWith('gerar-resumo-executivo-semanal', {
        body: { empresa_id: 'emp-1' },
      })
    );
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it('Reenviar mostra o erro da edge', async () => {
    mockInvoke.mockResolvedValue({ error: new Error('sem destinatários') });

    await abreResumo();
    await userEvent.click(screen.getByRole('button', { name: /reenviar/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalled());
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });
});
