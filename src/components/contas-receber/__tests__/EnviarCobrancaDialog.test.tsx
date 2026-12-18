import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EnviarCobrancaDialog } from '../EnviarCobrancaDialog';

// Mock window.open
const mockOpen = vi.fn();
Object.defineProperty(window, 'open', { value: mockOpen, writable: true });

// Mock sonner
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

// Etapa 202: o canal SMS chama a edge `enviar-sms-cobranca`.
const mockInvoke = vi.fn();
// O canal WhatsApp le o telefone do cliente para abrir a conversa no Zapp.
const mockMaybeSingle = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => mockInvoke(...args) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => mockMaybeSingle() }) }),
    }),
  },
}));

describe('EnviarCobrancaDialog', () => {
  const conta = {
    id: 'test-1',
    cliente_nome: 'Cliente Teste',
    descricao: 'Serviço mensal',
    valor: 1500,
    data_vencimento: '2025-03-15',
    status: 'pendente',
    empresa_id: 'empresa-1',
    cliente_id: 'cliente-1',
  };

  beforeEach(() => {
    mockOpen.mockClear();
    mockInvoke.mockReset();
    mockMaybeSingle.mockReset();
    mockMaybeSingle.mockResolvedValue({ data: { telefone: '11999998888' }, error: null });
  });

  // ===== #2: Enviar Cobrança funcional =====
  describe('Gap #2 - Enviar Cobrança funcional', () => {
    it('renderiza dialog quando open=true', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      expect(screen.getByText('Enviar Cobrança')).toBeInTheDocument();
    });

    it('não renderiza quando conta é null', () => {
      const { container } = render(
        <EnviarCobrancaDialog conta={null} open={true} onOpenChange={vi.fn()} />
      );
      expect(container.innerHTML).toBe('');
    });

    it('exibe informações da conta no dialog', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      expect(screen.getByText('Cliente Teste')).toBeInTheDocument();
      expect(screen.getByText(/Serviço mensal/)).toBeInTheDocument();
    });

    it('exibe 4 canais: WhatsApp, E-mail, SMS, Telefone', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      expect(screen.getByText('WhatsApp')).toBeInTheDocument();
      expect(screen.getByText('E-mail')).toBeInTheDocument();
      expect(screen.getByText(/SMS/)).toBeInTheDocument();
      expect(screen.getByText('Telefone')).toBeInTheDocument();
    });

    it('WhatsApp é selecionado por padrão', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      const whatsappBtn = screen.getByText('WhatsApp').closest('button');
      expect(whatsappBtn?.className).toContain('success');
    });

    it('abre a conversa do cliente no Zapp ao enviar', async () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      fireEvent.click(screen.getByText(/Enviar via WhatsApp/i));
      await waitFor(() =>
        expect(mockOpen).toHaveBeenCalledWith(
          expect.stringContaining('view=inbox&telefone=5511999998888'),
          '_blank',
          'noopener,noreferrer'
        )
      );
      expect(mockOpen.mock.calls[0][0]).not.toContain('wa.me');
    });

    it('nao abre nada quando o cliente nao tem telefone valido', async () => {
      mockMaybeSingle.mockResolvedValue({ data: { telefone: '' }, error: null });
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);
      fireEvent.click(screen.getByText(/Enviar via WhatsApp/i));
      await waitFor(() => expect(mockMaybeSingle).toHaveBeenCalled());
      expect(mockOpen).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalledWith(false);
    });

    it('abre mailto ao enviar por email', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      fireEvent.click(screen.getByText('E-mail'));
      fireEvent.click(screen.getByText(/Enviar via E-mail/i));
      expect(mockOpen).toHaveBeenCalledWith(
        expect.stringContaining('mailto:'),
        '_blank',
        'noopener,noreferrer'
      );
    });

    it('exibe mensagem padrão como placeholder', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      const textarea = screen.getByPlaceholderText(/Olá Cliente Teste/i);
      expect(textarea).toBeInTheDocument();
    });

    it('permite customizar mensagem', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      const textarea = screen.getByRole('textbox');
      fireEvent.change(textarea, { target: { value: 'Mensagem customizada' } });
      expect(screen.getByDisplayValue('Mensagem customizada')).toBeInTheDocument();
    });

    it('fecha dialog ao clicar cancelar', () => {
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);
      fireEvent.click(screen.getByText('Cancelar'));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('fecha dialog após enviar', async () => {
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);
      fireEvent.click(screen.getByText(/Enviar via/));
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });

    it('inclui nome do cliente na mensagem WhatsApp', async () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      fireEvent.click(screen.getByText(/Enviar via/));
      await waitFor(() => expect(mockOpen).toHaveBeenCalled());
      const url = mockOpen.mock.calls[0][0] as string;
      expect(new URL(url).searchParams.get('texto')).toContain('Cliente Teste');
    });

    it('alterna canal ao clicar', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      fireEvent.click(screen.getByText('E-mail'));
      expect(screen.getByText(/Enviar via E-mail/)).toBeInTheDocument();
    });

    // Etapa 202 (ACH-UI-05): o canal SMS era um placeholder desabilitado; agora
    // é enviado pela edge e o desfecho real é mostrado ao usuário.
    it('canal SMS fica habilitado e chama a edge de envio', async () => {
      mockInvoke.mockResolvedValue({
        data: { resultados: [{ status: 'enviado', provider_message_id: 'SM1' }] },
        error: null,
      });
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);

      const smsBtn = screen.getByText('SMS').closest('button');
      expect(smsBtn).not.toBeDisabled();
      fireEvent.click(smsBtn as HTMLButtonElement);
      expect(screen.getByText(/Enviar via SMS/)).toBeInTheDocument();

      fireEvent.click(screen.getByText(/Enviar via SMS/));

      await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
      expect(mockInvoke).toHaveBeenCalledWith(
        'enviar-sms-cobranca',
        expect.objectContaining({
          body: expect.objectContaining({
            empresa_id: 'empresa-1',
            contas: [expect.objectContaining({ conta_receber_id: 'test-1' })],
          }),
        })
      );
      // SMS nunca abre o link do WhatsApp.
      expect(mockOpen).not.toHaveBeenCalled();
    });

    it('SMS sem celular válido avisa e mantém o diálogo aberto', async () => {
      mockInvoke.mockResolvedValue({
        data: { resultados: [{ status: 'sem_telefone', erro: 'Cliente sem telefone' }] },
        error: null,
      });
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);

      fireEvent.click(screen.getByText('SMS'));
      fireEvent.click(screen.getByText(/Enviar via SMS/));

      const { toast } = await import('sonner');
      await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(onOpenChange).not.toHaveBeenCalledWith(false);
    });

    // Canal Telefone: a ligacao sai pela central (Hello V3), nao do celular do
    // cobrador. A rota do Hello preenche o softphone e espera o clique em Ligar.
    it('canal Telefone abre a chamada no Hello com o telefone do cliente', async () => {
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);

      fireEvent.click(screen.getByText('Telefone'));
      fireEvent.click(screen.getByText('Abrir no Hello'));

      await waitFor(() => expect(mockOpen).toHaveBeenCalled());
      expect(mockOpen).toHaveBeenCalledWith(
        'https://hello-v3.vercel.app/calls?tel=5511999998888&origem=finance&ref=test-1&nome=Cliente+Teste',
        '_blank',
        'noopener,noreferrer'
      );
      expect(mockInvoke).not.toHaveBeenCalled();
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    });

    it('canal Telefone nao pede mensagem', () => {
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={vi.fn()} />);
      expect(screen.getByRole('textbox')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Telefone'));
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('canal Telefone nao abre nada sem telefone valido', async () => {
      mockMaybeSingle.mockResolvedValue({ data: { telefone: '' }, error: null });
      const onOpenChange = vi.fn();
      render(<EnviarCobrancaDialog conta={conta} open={true} onOpenChange={onOpenChange} />);

      fireEvent.click(screen.getByText('Telefone'));
      fireEvent.click(screen.getByText('Abrir no Hello'));

      await waitFor(() => expect(mockMaybeSingle).toHaveBeenCalled());
      expect(mockOpen).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalledWith(false);
    });

    it('SMS não é enviado quando o título não tem empresa', async () => {
      const onOpenChange = vi.fn();
      render(
        <EnviarCobrancaDialog
          conta={{ ...conta, empresa_id: null }}
          open={true}
          onOpenChange={onOpenChange}
        />
      );

      fireEvent.click(screen.getByText('SMS'));
      fireEvent.click(screen.getByText(/Enviar via SMS/));

      const { toast } = await import('sonner');
      expect(toast.error).toHaveBeenCalled();
      expect(mockInvoke).not.toHaveBeenCalled();
    });
  });
});
