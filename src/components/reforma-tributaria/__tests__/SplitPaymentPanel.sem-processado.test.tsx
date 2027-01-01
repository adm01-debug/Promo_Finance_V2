import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { gravacoes } = vi.hoisted(() => ({ gravacoes: [] as unknown[] }));

vi.mock('@/integrations/supabase/client', () => {
  const linhas = [
    {
      id: 't1',
      empresa_id: 'emp-1',
      documento_numero: 'NF-77',
      valor_operacao: 1000,
      valor_liquido: 990,
      cbs_retido: 9,
      ibs_retido: 1,
      is_retido: 0,
      total_retido: 10,
      status: 'pendente',
      created_at: '2026-12-31T12:00:00Z',
    },
  ];
  const consulta = {
    select: () => consulta,
    order: () => consulta,
    eq: () => consulta,
    update: (valores: unknown) => {
      gravacoes.push(valores);
      return consulta;
    },
    then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: linhas, error: null }).then(ok),
  };
  return { supabase: { from: () => consulta } };
});

vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: () => ({ data: [{ id: 'emp-1', razao_social: 'Empresa Teste' }] }),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ onValueChange }: { onValueChange: (v: string) => void }) => (
    <button onClick={() => onValueChange('emp-1')}>escolher empresa</button>
  ),
  SelectContent: () => null,
  SelectItem: () => null,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

import { SplitPaymentPanel } from '../SplitPaymentPanel';

// O split payment não está em vigor: nenhuma ação da tela pode marcar uma
// simulação como "processado" nem inventar protocolo (FIS-04 / E017).
describe('SplitPaymentPanel sem retenção fictícia', () => {
  beforeEach(() => {
    gravacoes.length = 0;
  });

  it('lista a simulação pendente sem oferecer nem gravar o processamento', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SplitPaymentPanel />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByText('escolher empresa'));

    const linha = (await screen.findByText('NF-77')).closest('tr')!;
    expect(linha).toHaveTextContent('pendente');
    linha.querySelectorAll('button').forEach((b) => fireEvent.click(b));

    expect(screen.queryByRole('button', { name: /processar/i })).not.toBeInTheDocument();
    expect(gravacoes).toEqual([]);
    expect(screen.getByText(/nenhuma retenção é devida/i)).toBeInTheDocument();
  });
});
