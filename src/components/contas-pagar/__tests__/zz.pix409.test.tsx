import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EdgeFunctionError } from '@/lib/edge-function-error';
const h = vi.hoisted(() => ({ m: vi.fn() }));
vi.mock('@/hooks/useAsaas', () => ({ useAsaas: () => ({ transferirPix: { mutateAsync: h.m, isPending: false } }) }));
import { PagarViaPixDialog } from '../PagarViaPixDialog';
it('empresa sem conta Asaas: o que a pessoa le', async () => {
  h.m.mockRejectedValue(new EdgeFunctionError({ functionName: 'asaas-proxy', status: 409, code: 'CONFLICT', message: 'Esta empresa ainda não tem conta Asaas configurada.', body: { motivo: 'empresa_sem_conta_asaas' } as never }));
  const conta = { id: 'c', empresa_id: 'b', valor: 100, valor_pago: 0, fornecedor_nome: 'Fornecedor X' } as never;
  render(<PagarViaPixDialog conta={conta} open onOpenChange={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: /Pagar via PIX/ }));
  await waitFor(() => expect(h.m).toHaveBeenCalled()); await new Promise((r) => setTimeout(r, 100));
  console.log('TELA DIZ:', document.body.textContent?.match(/Possível pagamento duplicado.*?mesmo assim\?/)?.[0] ?? 'nada sobre duplicado');
  expect(document.body.textContent).not.toContain('Possível pagamento duplicado');
});
