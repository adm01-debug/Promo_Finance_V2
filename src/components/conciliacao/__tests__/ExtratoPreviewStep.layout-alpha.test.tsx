/**
 * Item 47 — o botão "Salvar Layout" do mapeamento CSV era morto: os campos não
 * tinham `value`/`onChange` e o botão não tinha `onClick`, então o layout nunca
 * era gravado e o parser sempre caía na detecção automática de colunas.
 *
 * Aqui se verifica o contrato do componente: digitar persiste no estado, o
 * botão entrega o mapa completo ao salvador, e sem conta vinculada ele fica
 * desabilitado em vez de fingir que salvou.
 */
import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'empresa-A' }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.then = (resolve: (v: unknown) => void) => {
    resolve({ data: [], error: null });
    return Promise.resolve({ data: [], error: null });
  };
  return { supabase: { from: () => chain } };
});
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TooltipProvider: ({ children }: { children?: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

import { ExtratoPreviewStep } from '../ExtratoPreviewStep';
import type { ExtratoOFX } from '@/lib/ofx-parser';

const extrato: ExtratoOFX = {
  nomeArquivo: 'extrato.csv',
  formato: 'CSV',
  conta: { banco: null, agencia: null, conta: null },
  transacoes: [
    {
      data: new Date('2026-12-01T00:00:00Z'),
      valor: 100,
      descricao: 'PIX RECEBIDO',
    } as ExtratoOFX['transacoes'][number],
  ],
} as ExtratoOFX;

const montar = (props: Partial<Parameters<typeof ExtratoPreviewStep>[0]> = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ExtratoPreviewStep
        extrato={extrato}
        avisos={[]}
        selectedTransacoes={new Set()}
        onToggleTransacao={() => {}}
        onToggleAll={() => {}}
        {...props}
      />
    </QueryClientProvider>
  );
};

const abrirMapeamento = () => fireEvent.click(screen.getByRole('button', { name: /mapeamento/i }));

describe('mapeamento de colunas do extrato (item 47)', () => {
  it('carrega o layout salvo e entrega o mapa completo ao salvar', async () => {
    const onSalvar = vi.fn(async () => {});
    montar({
      mapeamentoInicial: { data: 'Dt', valor: 'Vlr' },
      onSalvarMapeamento: onSalvar,
    });
    abrirMapeamento();

    const campoData = screen.getByPlaceholderText('Ex: Data') as HTMLInputElement;
    expect(campoData.value).toBe('Dt');

    fireEvent.change(campoData, { target: { value: 'Data Lançamento' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar layout/i }));

    await waitFor(() => expect(onSalvar).toHaveBeenCalledTimes(1));
    expect(onSalvar).toHaveBeenCalledWith({
      data: 'Data Lançamento',
      valor: 'Vlr',
    });
  });

  it('sem conta vinculada o botão fica desabilitado e avisa o motivo', () => {
    montar();
    abrirMapeamento();

    expect(screen.getByRole('button', { name: /salvar layout/i })).toBeDisabled();
    expect(screen.getByText(/vincule uma conta bancária para salvar o layout/i)).toBeTruthy();
  });
});
