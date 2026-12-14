/**
 * O painel anunciava "Integracao configurada e funcionando" porque a edge
 * respondeu 200, mas `whatsapp-ia-proativo` so devolve o link do Zapp Web V2
 * (nao ha Cloud API no projeto). Estes testes travam o comportamento honesto:
 * abrir o link de verdade, avisar o usuario e nao prometer integracao
 * configurada.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const mockInvoke = vi.hoisted(() => vi.fn());
const mockOpenExternal = vi.hoisted(() => vi.fn());

vi.mock('sonner', () => ({ toast: mockToast }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));
vi.mock('@/lib/open-external', () => ({ openExternal: mockOpenExternal }));

import { WhatsAppConfigPanel } from '../WhatsAppConfigPanel';

describe('WhatsAppConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exige numero antes de chamar a edge', async () => {
    render(<WhatsAppConfigPanel />);
    await userEvent.click(screen.getByRole('button', { name: /Enviar Teste/i }));
    expect(mockToast.error).toHaveBeenCalledWith('Informe um numero para teste');
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it('abre o link devolvido pela edge e nao anuncia integracao configurada', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        success: true,
        whatsapp_link: 'https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511999999999&texto=oi',
      },
      error: null,
    });
    mockOpenExternal.mockReturnValue(true);
    render(<WhatsAppConfigPanel />);
    await userEvent.type(screen.getByLabelText(/Numero para teste/i), '5511999999999');
    await userEvent.click(screen.getByRole('button', { name: /Enviar Teste/i }));

    await waitFor(() =>
      expect(mockOpenExternal).toHaveBeenCalledWith(
        'https://zapp-web-v2.vercel.app/?view=inbox&telefone=5511999999999&texto=oi'
      )
    );
    expect(mockToast.success).toHaveBeenCalledWith(
      'Conversa aberta no Zapp Web - conclua o envio por la.'
    );
    expect(screen.queryByText(/Integra..o configurada e funcionando/i)).toBeNull();
    expect(screen.getByText(/Link de teste aberto para 5511999999999/i)).toBeInTheDocument();
  });

  it('deixa claro que as credenciais da Cloud API nao sao digitadas na tela', () => {
    render(<WhatsAppConfigPanel />);
    expect(screen.getByLabelText(/Phone Number ID/i)).toBeDisabled();
    expect(screen.getByLabelText(/Access Token/i)).toBeDisabled();
    expect(
      screen.getByText(/Envio pelo Zapp Web V2, sem Cloud API da Meta/i)
    ).toBeInTheDocument();
  });
});
