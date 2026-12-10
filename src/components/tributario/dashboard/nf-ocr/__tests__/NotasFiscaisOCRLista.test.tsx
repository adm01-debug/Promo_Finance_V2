import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const m = vi.hoisted(() => ({
  rows: [] as unknown[],
  listError: null as unknown,
  mutResult: { data: [{ id: 'n1' }] as unknown[], error: null as unknown },
  roles: ['admin'] as string[],
  calls: [] as Array<{ op: string; payload?: unknown; eq: Array<[string, unknown]> }>,
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (op: string, payload?: unknown) => {
    const call = { op, payload, eq: [] as Array<[string, unknown]> };
    m.calls.push(call);
    const b: Record<string, unknown> = {
      eq: (c: string, v: unknown) => {
        call.eq.push([c, v]);
        return b;
      },
      order: () => b,
      limit: () => Promise.resolve({ data: m.rows, error: m.listError }),
      select: () => (op === 'select' ? b : Promise.resolve(m.mutResult)),
    };
    return b;
  };
  return {
    supabase: {
      from: () => ({
        select: () => builder('select'),
        update: (p: unknown) => builder('update', p),
        delete: () => builder('delete'),
      }),
    },
  };
});
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ hasRole: (r: string[]) => r.some((x) => m.roles.includes(x)) }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from 'sonner';
import { NotasFiscaisOCRLista } from '../NotasFiscaisOCRLista';

// Esquema real da tabela depois de 20261209160000_a7_colunas_inexistentes: o
// conteúdo da nota vive todo em `dados_extraidos`.
const nota = (over: Record<string, unknown> = {}) => ({
  id: 'n1',
  empresa_id: 'e1',
  status: 'processada',
  arquivo_nome: 'nf121.pdf',
  arquivo_tipo: 'application/pdf',
  arquivo_url: 'https://files.example.com/nf121.pdf',
  conta_pagar_id: null,
  criado_por: null,
  dados_extraidos: {
    numero_nf: '121',
    serie: '1',
    razao_social_emissor: 'Metalúrgica SP',
    cnpj_emissor: '12345678000190',
    valor_total: 48500,
    data_emissao: '2026-06-15',
    impostos: { icms: 8730 },
    itens: [{ descricao: 'Chapa de aço', quantidade: 3, valor_total: 100 }],
  },
  erro_mensagem: null,
  mensagem_erro: null,
  created_at: '2026-06-15T10:00:00Z',
  updated_at: '2026-06-15T10:00:00Z',
  ...over,
});

const renderLista = (empresaId: string | undefined = 'e1') => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return render(<NotasFiscaisOCRLista empresaId={empresaId} />, { wrapper });
};

beforeEach(() => {
  m.rows = [nota()];
  m.listError = null;
  m.mutResult = { data: [{ id: 'n1' }], error: null };
  m.roles = ['admin'];
  m.calls = [];
  vi.clearAllMocks();
});

describe('NotasFiscaisOCRLista', () => {
  it('lista as notas da empresa filtrando por empresa_id', async () => {
    renderLista();
    expect(await screen.findByText(/NF 121 · Metalúrgica SP/)).toBeInTheDocument();
    expect(screen.getByText('Processada')).toBeInTheDocument();
    expect(m.calls[0].eq).toContainEqual(['empresa_id', 'e1']);
  });

  it('não consulta sem empresa ativa', () => {
    renderLista('');
    expect(screen.getByText(/Selecione uma empresa/)).toBeInTheDocument();
    expect(m.calls).toHaveLength(0);
  });

  it('mostra estado vazio', async () => {
    m.rows = [];
    renderLista();
    expect(await screen.findByText('Nenhuma NF processada ainda.')).toBeInTheDocument();
  });

  it('mostra erro de carga com tentar novamente', async () => {
    m.listError = new Error('boom');
    renderLista();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('mostra status de erro e a mensagem de erro na linha', async () => {
    m.rows = [nota({ status: 'erro', mensagem_erro: 'IA indisponível' })];
    renderLista();
    expect(await screen.findByText('IA indisponível')).toBeInTheDocument();
    expect(screen.getByText('Erro')).toBeInTheDocument();
  });

  it('abre o detalhe com itens, impostos e link do arquivo', async () => {
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByText(/Chapa de aço × 3/)).toBeInTheDocument();
    expect(within(dlg).getByText('ICMS')).toBeInTheDocument();
    expect(within(dlg).getByRole('link', { name: /Abrir/ })).toHaveAttribute(
      'href',
      'https://files.example.com/nf121.pdf'
    );
  });

  it('corrige campos e envia UPDATE filtrado por id e empresa', async () => {
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    await user.click(await screen.findByRole('button', { name: /Corrigir dados/ }));
    const numero = screen.getByLabelText('Número');
    await user.clear(numero);
    await user.type(numero, '999');
    await user.click(screen.getByRole('button', { name: 'Salvar correções' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Nota fiscal atualizada'));
    const upd = m.calls.find((c) => c.op === 'update');
    // O UPDATE é uma mesclagem de `dados_extraidos`: não há mais coluna por
    // campo, e o payload antigo (numero, valor_total, ...) não gravava nada.
    expect(upd?.payload).toEqual({
      dados_extraidos: {
        numero_nf: '999',
        serie: '1',
        razao_social_emissor: 'Metalúrgica SP',
        cnpj_emissor: '12345678000190',
        valor_total: 48500,
        data_emissao: '2026-06-15',
        impostos: { icms: 8730 },
        itens: [{ descricao: 'Chapa de aço', quantidade: 3, valor_total: 100 }],
      },
    });
    expect(upd?.eq).toEqual([
      ['id', 'n1'],
      ['empresa_id', 'e1'],
    ]);
  });

  it('bloqueia o envio com CNPJ inválido e não chama o banco', async () => {
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    await user.click(await screen.findByRole('button', { name: /Corrigir dados/ }));
    const cnpj = screen.getByLabelText('CNPJ do emitente');
    await user.clear(cnpj);
    await user.type(cnpj, '123');
    await user.click(screen.getByRole('button', { name: 'Salvar correções' }));
    expect(await screen.findByText('CNPJ deve ter 14 dígitos')).toBeInTheDocument();
    expect(m.calls.some((c) => c.op === 'update')).toBe(false);
  });

  it('trata UPDATE sem linha afetada (RLS) como erro', async () => {
    m.mutResult = { data: [], error: null };
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    await user.click(await screen.findByRole('button', { name: /Corrigir dados/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar correções' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('admin exclui após confirmação', async () => {
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    await user.click(await screen.findByRole('button', { name: /Excluir/ }));
    expect(await screen.findByText('Excluir nota fiscal')).toBeInTheDocument();
    expect(m.calls.some((c) => c.op === 'delete')).toBe(false);
    const botoes = screen.getAllByRole('button', { name: 'Excluir' });
    await user.click(botoes[botoes.length - 1]);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Nota fiscal excluída'));
    expect(m.calls.find((c) => c.op === 'delete')?.eq).toEqual([
      ['id', 'n1'],
      ['empresa_id', 'e1'],
    ]);
  });

  it('financeiro edita mas não vê Excluir', async () => {
    m.roles = ['financeiro'];
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    expect(await screen.findByRole('button', { name: /Corrigir dados/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir/ })).not.toBeInTheDocument();
  });

  it('visualizador não vê ações de edição nem exclusão', async () => {
    m.roles = ['visualizador'];
    const user = userEvent.setup();
    renderLista();
    await user.click(await screen.findByRole('button', { name: /Ver detalhes da NF 121/ }));
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: /Corrigir dados/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir/ })).not.toBeInTheDocument();
  });
});
