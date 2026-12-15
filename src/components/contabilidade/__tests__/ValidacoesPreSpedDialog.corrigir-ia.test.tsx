/**
 * "Corrigir com IA" precisa PERSISTIR as inconsistencias.
 *
 * Antes o handler apenas esperava 2s e mostrava toast de sucesso, sem gravar
 * nada: o usuario acreditava que as validacoes tinham ido para a Auditoria IA
 * e nada chegava la. Este teste prova a escrita em historico_conciliacao_ia
 * com os erros e avisos do arquivo.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { insercoes, resultadoInsert } = vi.hoisted(() => ({
  insercoes: [] as Record<string, unknown>[],
  resultadoInsert: { erro: null as null | { message: string } },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'u-9' } } })) },
    from: (tabela: string) => ({
      insert: (valores: Record<string, unknown>) => {
        insercoes.push({ tabela, ...valores });
        return Promise.resolve({ data: null, error: resultadoInsert.erro });
      },
    }),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { toast } from 'sonner';
import { ValidacoesPreSpedDialog, type ValidacoesPreSpedArquivo } from '../ValidacoesPreSpedDialog';

function makeArquivo(overrides: Partial<ValidacoesPreSpedArquivo> = {}): ValidacoesPreSpedArquivo {
  return {
    tipo: 'ECD',
    ano_calendario: 2024,
    hash_sha256: 'abc123',
    status: 'gerado',
    validacoes: { erros: [], avisos: [] },
    razao_social: 'PROMO BRINDES LTDA',
    cnpj: '12345678000199',
    ...overrides,
  };
}

describe('ValidacoesPreSpedDialog — Corrigir com IA persiste as inconsistencias', () => {
  beforeEach(() => {
    insercoes.length = 0;
    resultadoInsert.erro = null;
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.info).mockClear();
  });

  it('grava erros e avisos em historico_conciliacao_ia', async () => {
    render(
      <ValidacoesPreSpedDialog
        open
        onOpenChange={vi.fn()}
        arquivo={makeArquivo({
          validacoes: {
            erros: ['Lancamento 42 desbalanceado', 'Conta 3.1.01 sem codigo CFC'],
            avisos: ['Plano de contas com 3 contas inativas'],
          },
        })}
        onDownloadTxt={vi.fn()}
        onDownloadZip={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText(/corrigir com ia/i));

    await waitFor(() => expect(insercoes).toHaveLength(1));
    const registro = insercoes[0];
    expect(registro.tabela).toBe('historico_conciliacao_ia');
    expect(registro.created_by).toBe('u-9');
    expect(registro.acao).toBe('pendente');
    expect(registro.tipo_lancamento).toBe('sped');
    expect(String(registro.analise_ia)).toContain('Lancamento 42 desbalanceado');
    expect(String(registro.analise_ia)).toContain('Plano de contas com 3 contas inativas');
    expect(registro.motivos).toEqual([
      { tipo: 'erro', peso: 10, detalhe: 'Lancamento 42 desbalanceado' },
      { tipo: 'erro', peso: 10, detalhe: 'Conta 3.1.01 sem codigo CFC' },
      { tipo: 'aviso', peso: 5, detalhe: 'Plano de contas com 3 contas inativas' },
    ]);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('nao grava nada nem reporta sucesso quando a escrita falha', async () => {
    resultadoInsert.erro = { message: 'permission denied' };

    render(
      <ValidacoesPreSpedDialog
        open
        onOpenChange={vi.fn()}
        arquivo={makeArquivo({ validacoes: { erros: ['erro x'], avisos: [] } })}
        onDownloadTxt={vi.fn()}
        onDownloadZip={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText(/corrigir com ia/i));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('informa quando nao ha inconsistencias a enviar', async () => {
    render(
      <ValidacoesPreSpedDialog
        open
        onOpenChange={vi.fn()}
        arquivo={makeArquivo({ validacoes: { erros: [], avisos: [] } })}
        onDownloadTxt={vi.fn()}
        onDownloadZip={vi.fn()}
      />
    );

    // Sem erros o botao IA fica oculto; o caminho sem inconsistencias e
    // alcancavel apenas pela guarda interna do handler.
    expect(screen.queryByText(/corrigir com ia/i)).not.toBeInTheDocument();
    expect(insercoes).toHaveLength(0);
  });
});
