import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import { EdgeFunctionError } from '@/lib/edge-function-error';
import type { ContaPagarType } from '@/hooks/useContasPagarLogic.types';

const { enviar } = vi.hoisted(() => ({ enviar: vi.fn() }));
vi.mock('@/hooks/useAsaas', () => ({
  useAsaas: () => ({ transferirPix: { mutateAsync: enviar, isPending: false } }),
}));

import { PagarViaPixDialog } from '../PagarViaPixDialog';

const conta = {
  id: 'c1',
  empresa_id: 'e1',
  valor: 100,
  valor_pago: 0,
  fornecedor_nome: 'Tintas',
} as unknown as ContaPagarType;

// As duas recusas chegam como 409: só o motivo as separa.
const pagarCom = async (motivo: string) => {
  enviar.mockRejectedValue(
    new EdgeFunctionError({
      functionName: 'asaas-proxy',
      status: 409,
      code: 'CONFLICT',
      message: 'recusado',
      body: { code: 'CONFLICT', message: 'recusado', motivo } as never,
    })
  );
  render(<PagarViaPixDialog conta={conta} open onOpenChange={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: /Pagar via PIX/ }));
  await waitFor(() => expect(enviar).toHaveBeenCalled());
};

describe('PagarViaPixDialog — recusa do servidor', () => {
  it('duplicidade no dia pede confirmação', async () => {
    await pagarCom('possivel_duplicidade');
    expect(await screen.findByText('Possível pagamento duplicado')).toBeInTheDocument();
  });

  it('empresa sem conta Asaas não vira aviso de duplicidade', async () => {
    await pagarCom('empresa_sem_conta_asaas');
    expect(screen.queryByText('Possível pagamento duplicado')).not.toBeInTheDocument();
  });
});
