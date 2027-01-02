import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ExportacaoSPED } from '../ExportacaoSPED';

const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/lib/sped-generator', () => ({
  gerarEFD_Contribuicoes: () => '|0000|',
  downloadArquivoSPED: vi.fn(),
  validarArquivoSPED: () => ({ valido: true, erros: [] }),
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: () => ({
    data: [{ id: 'e1', razao_social: 'Empresa Teste', cnpj: '00000000000000', estado: 'SP' }],
  }),
}));
vi.mock('@/hooks/useOperacoesTributaveis', () => ({
  useOperacoesTributaveis: () => ({ operacoes: [] }),
}));
vi.mock('@/hooks/useCreditosTributarios', () => ({
  useCreditosTributarios: () => ({ creditos: [] }),
}));
vi.mock('@/hooks/useApuracoesTributarias', () => ({
  useApuracoesTributarias: () => ({ apuracoes: [] }),
}));

describe('ExportacaoSPED (E008)', () => {
  it('gerar EFD-Contribuições avisa que é incompleto, sem "sucesso"', async () => {
    render(
      <MemoryRouter>
        <ExportacaoSPED empresaId="e1" />
      </MemoryRouter>
    );
    expect(screen.queryByText(/formato oficial para transmissão/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Gerar e Baixar Arquivo SPED/ }));

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(
        'Arquivo incompleto — não transmita',
        expect.anything()
      )
    );
    expect(toast.success).not.toHaveBeenCalled();
  });
});
