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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import { TransferenciaPixDialog } from '../TransferenciaPixDialog';

const EMPRESA = '11111111-1111-4111-8111-111111111111';
const CPF_VALIDO = '52998224725';

function renderDialogo() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onOpenChange = vi.fn();
  const ui = (props: { open: boolean; onOpenChange: (v: boolean) => void }): ReactNode => (
    <QueryClientProvider client={queryClient}>
      <TransferenciaPixDialog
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

async function preencherEConfirmar(valor = '100') {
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

describe('TransferenciaPixDialog — idempotência', () => {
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
    });
    expect(typeof payloads()[0].idempotency_key).toBe('string');
  });

  it('com mais de uma empresa, a confirmação diz de qual conta sai', async () => {
    mockEmUso.mockReturnValue({
      empresa: null,
      opcoes: [{ id: EMPRESA, nome: 'Matriz', cnpj: '11' }],
      temEscolha: true,
    });
    renderDialogo();
    fireEvent.change(screen.getByPlaceholderText('100.00'), { target: { value: '100' } });
    fireEvent.change(screen.getByPlaceholderText('Chave Pix do destinatário'), {
      target: { value: CPF_VALIDO },
    });
    fireEvent.click(screen.getByRole('button', { name: /enviar pix/i }));
    await waitFor(() => expect(document.body.textContent).toContain('saindo da conta de Matriz'));
    expect(document.body.textContent).toContain('Empresa: Matriz');
  });
});
