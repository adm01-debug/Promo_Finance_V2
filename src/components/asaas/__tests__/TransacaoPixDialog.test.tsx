/**
 * Etapa 092 — trava a idempotência do Pix no diálogo.
 * (a) retentativa após falha reusa a MESMA idempotency_key;
 * (b) nova intenção depois de um sucesso usa chave DIFERENTE;
 * (c) o payload leva valor numérico, chave_pix, tipo_chave e empresa_id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EdgeFunctionError } from '@/lib/edge-function-error';

const { mockMutateAsync } = vi.hoisted(() => ({ mockMutateAsync: vi.fn() }));

const { mockEmUso } = vi.hoisted(() => ({
  mockEmUso: vi.fn(() => ({ empresa: null, opcoes: [] as unknown[], temEscolha: false })),
}));
vi.mock('@/hooks/useEmpresaEmUso', () => ({ useEmpresaEmUso: () => mockEmUso() }));
vi.mock('@/hooks/useAsaas', () => ({
  useAsaas: () => ({
    transferirPix: { mutateAsync: mockMutateAsync, isPending: false },
  }),
}));

// Título em aberto da empresa: o PIX de fornecedor sempre sai por um título.
const TITULO = {
  id: 'conta-1',
  descricao: 'NF 900 Tintas',
  valor: 500,
  valor_pago: 0,
  fornecedor_nome: 'Tintas SA',
  fornecedor_id: 'f1',
  user_id: 'u1',
};
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        in: () => builder,
        order: () => builder,
        limit: () => Promise.resolve({ data: [TITULO], error: null }),
      };
      return builder;
    },
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import { TransacaoPixDialog } from '../TransacaoPixDialog';

const EMPRESA = '11111111-1111-4111-8111-111111111111';
const CPF_VALIDO = '52998224725';

function renderDialogo() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onOpenChange = vi.fn();
  const ui = (props: { open: boolean; onOpenChange: (v: boolean) => void }): ReactNode => (
    <QueryClientProvider client={queryClient}>
      <TransacaoPixDialog
        open={props.open}
        onOpenChange={props.onOpenChange}
        empresaId={EMPRESA}
      />
    </QueryClientProvider>
  );
  const view = render(ui({ open: true, onOpenChange }));
  return {
    ...view,
    onOpenChange,
    rerenderCom: (open: boolean) => view.rerender(ui({ open, onOpenChange })),
  };
}

async function escolherTitulo() {
  fireEvent.click(await screen.findByRole('combobox', { name: /título \(conta a pagar\)/i }));
  fireEvent.click(await screen.findByRole('option', { name: /NF 900 Tintas/ }));
}

async function preencherEConfirmar(valor = '100') {
  await escolherTitulo();
  fireEvent.change(screen.getByPlaceholderText('100.00'), { target: { value: valor } });
  fireEvent.change(screen.getByPlaceholderText('Chave Pix do destinatário'), {
    target: { value: CPF_VALIDO },
  });
  fireEvent.click(screen.getByRole('button', { name: /enviar pix/i }));
  // Dois diálogos Radix ficam montados ao mesmo tempo (o de entrada e o de
  // confirmação), então `role=button` fora do diálogo de foco fica com
  // aria-hidden — consulta pelo DOM resolve o botão de confirmação.
  const confirmar = await waitFor(() => {
    const botao = Array.from(document.querySelectorAll('button')).find((b) =>
      /sim, transferir/i.test(b.textContent ?? '')
    );
    if (!botao) throw new Error('botão de confirmação ainda não montado');
    return botao;
  });
  fireEvent.click(confirmar);
}

const payloads = () => mockMutateAsync.mock.calls.map((c) => c[0] as Record<string, unknown>);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TransacaoPixDialog — idempotência', () => {
  it('(a) retentativa após falha carrega a mesma idempotency_key', async () => {
    mockMutateAsync.mockRejectedValueOnce(new Error('falha de rede'));
    mockMutateAsync.mockResolvedValueOnce({ id: 'tra_1' });
    renderDialogo();

    await preencherEConfirmar();
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

    await preencherEConfirmar();
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(2));

    const [primeira, segunda] = payloads();
    expect(primeira.idempotency_key).toBeTruthy();
    expect(segunda.idempotency_key).toBe(primeira.idempotency_key as string);
  });

  it('(b) nova intenção depois de um sucesso usa idempotency_key diferente', async () => {
    mockMutateAsync.mockResolvedValue({ id: 'tra_1' });
    renderDialogo();

    await preencherEConfirmar();
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

    await preencherEConfirmar();
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(2));

    const [primeira, segunda] = payloads();
    expect(segunda.idempotency_key).not.toBe(primeira.idempotency_key as string);
  });

  it('(c) o payload enviado leva valor numérico, chave_pix, tipo_chave e empresa_id', async () => {
    mockMutateAsync.mockResolvedValue({ id: 'tra_1' });
    renderDialogo();

    await preencherEConfirmar('250.5');
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

    expect(payloads()[0]).toMatchObject({
      valor: 250.5,
      chave_pix: CPF_VALIDO,
      tipo_chave: 'CPF',
      empresa_id: EMPRESA,
      conta_pagar_id: TITULO.id,
    });
    expect(typeof payloads()[0].idempotency_key).toBe('string');
  });

  it('(E266) sem título escolhido não envia e avisa que o título é obrigatório', async () => {
    mockMutateAsync.mockResolvedValue({ id: 'tra_1' });
    renderDialogo();

    fireEvent.change(screen.getByPlaceholderText('100.00'), { target: { value: '100' } });
    fireEvent.change(screen.getByPlaceholderText('Chave Pix do destinatário'), {
      target: { value: CPF_VALIDO },
    });
    expect(screen.getByRole('button', { name: /enviar pix/i })).toBeDisabled();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('(E266) recusa de negócio fica escrita no diálogo, com o motivo do servidor', async () => {
    mockMutateAsync.mockRejectedValueOnce(
      new EdgeFunctionError({
        functionName: 'asaas-proxy',
        status: 422,
        code: 'UNPROCESSABLE',
        message: 'Chave bloqueada no Singu: Conta encerrada por fraude',
        body: {
          code: 'UNPROCESSABLE',
          message: 'Chave bloqueada no Singu: Conta encerrada por fraude',
          motivo: 'chave_bloqueada_no_singu',
        } as never,
      })
    );
    renderDialogo();

    await preencherEConfirmar();
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain('Conta encerrada por fraude');
  });

  it('(E266) funcao de bloqueio ausente na producao recusa o PIX e escreve o aviso', async () => {
    // Sem a migration 20261231223000, reservar_pix_fornecedor nao responde e o
    // proxy devolve 500. O PIX nao pode se passar por enviado.
    mockMutateAsync.mockRejectedValueOnce(
      new EdgeFunctionError({
        functionName: 'asaas-proxy',
        status: 500,
        code: 'POSTGRES_FUNCTION_NOT_FOUND',
        message: 'Nao foi possivel registrar a transferencia',
        body: {
          code: 'POSTGRES_FUNCTION_NOT_FOUND',
          message: 'Nao foi possivel registrar a transferencia',
        } as never,
      })
    );
    renderDialogo();

    await preencherEConfirmar();
    await waitFor(() => expect(mockMutateAsync).toHaveBeenCalledTimes(1));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain('Nenhum PIX foi enviado');
  });

  it('com mais de uma empresa, a confirmação diz de qual conta sai', async () => {
    mockEmUso.mockReturnValue({
      empresa: null,
      opcoes: [{ id: EMPRESA, nome: 'Matriz', cnpj: '11' }],
      temEscolha: true,
    });
    renderDialogo();
    await escolherTitulo();
    fireEvent.change(screen.getByPlaceholderText('100.00'), { target: { value: '100' } });
    fireEvent.change(screen.getByPlaceholderText('Chave Pix do destinatário'), {
      target: { value: CPF_VALIDO },
    });
    fireEvent.click(screen.getByRole('button', { name: /enviar pix/i }));
    await waitFor(() => expect(document.body.textContent).toContain('saindo da conta de Matriz'));
    expect(document.body.textContent).toContain('Empresa: Matriz');
  });
});
