/**
 * Painel de status da régua: título por etapa, contas vencidas e o que o
 * executor realmente disparou. As três consultas existiam sem consumidor.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, dados, mudarEtapa } = vi.hoisted(() => ({
  mudarEtapa: vi.fn(),
  auth: { currentEmpresaId: 'empresa-1' },
  dados: {
    status: { data: [] as unknown[], isLoading: false, isError: false },
    vencidas: { data: [] as unknown[], isLoading: false, isError: false },
    execucoes: { data: [] as unknown[], isLoading: false, isError: false },
  },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useCobrancas', () => ({
  ETAPAS_COBRANCA: ['preventiva', 'lembrete', 'cobranca', 'negociacao', 'juridico'],
  useUpdateEtapaCobranca: () => ({ mutate: mudarEtapa, isPending: false }),
  useReguaCobrancaStatus: () => dados.status,
  useContasVencidas: () => dados.vencidas,
}));
vi.mock('@/hooks/useReguaCobranca', () => ({
  useExecucoesReguaCobranca: () => dados.execucoes,
}));

import { ReguaStatusPanel } from '../ReguaStatusPanel';

describe('ReguaStatusPanel', () => {
  beforeEach(() => {
    dados.status = { data: [], isLoading: false, isError: false };
    dados.vencidas = { data: [], isLoading: false, isError: false };
    dados.execucoes = { data: [], isLoading: false, isError: false };
  });

  it('mostra etapa, próximo disparo e status de cada título da régua', () => {
    dados.status = {
      data: [
        {
          id: 's1',
          conta_receber_id: 'c1',
          etapa_atual: 'cobranca',
          status: 'pendente',
          status_cobranca: 'disparado',
          proxima_acao_data: '2026-12-20',
          data_ultima_acao: '2026-12-10T10:00:00Z',
        },
      ],
      isLoading: false,
      isError: false,
    };

    render(<ReguaStatusPanel />);

    expect(screen.getByText('Régua por título')).toBeInTheDocument();
    expect(screen.getByText('Cobrança')).toBeInTheDocument();
    expect(screen.getByText('Disparado')).toBeInTheDocument();
    expect(screen.getByText(/Próximo disparo: 20\/12\/2026/)).toBeInTheDocument();
  });

  it('soma o valor em aberto das contas vencidas e mostra os dias de atraso', () => {
    dados.vencidas = {
      data: [
        {
          id: 'r1',
          cliente_nome: 'Cliente A',
          valor: 1500,
          valor_recebido: 500,
          dias_atraso: 12,
          etapa_cobranca: 'juridico',
          status: 'vencido',
        },
        {
          id: 'r2',
          cliente_nome: 'Cliente B',
          valor: 250,
          valor_recebido: null,
          dias_atraso: 3,
          etapa_cobranca: null,
          status: 'vencido',
        },
      ],
      isLoading: false,
      isError: false,
    };

    render(<ReguaStatusPanel />);

    expect(screen.getByText('Cliente A')).toBeInTheDocument();
    expect(screen.getByText(/1\.250,00/)).toBeInTheDocument();
    expect(screen.getByText(/12 dia\(s\) de atraso/)).toBeInTheDocument();
    expect(screen.getByText(/2 título\(s\)/)).toBeInTheDocument();
  });

  it('muda a etapa de cobrança da conta vencida', () => {
    dados.vencidas = {
      data: [
        { id: 'r1', cliente_nome: 'Cliente A', valor: 100, dias_atraso: 5, etapa_cobranca: null },
      ],
      isLoading: false,
      isError: false,
    };
    render(<ReguaStatusPanel />);

    const seletor = screen.getByRole('combobox', { name: 'Etapa de cobrança de Cliente A' });
    expect(seletor).toHaveTextContent('Preventiva');
    fireEvent.keyDown(seletor, { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('option', { name: 'Jurídico' }));

    expect(mudarEtapa).toHaveBeenCalledWith({ id: 'r1', etapa: 'juridico' });
  });

  it('lista os disparos com cliente, canal e a mensagem de erro real', () => {
    dados.execucoes = {
      data: [
        {
          id: 'e1',
          empresa_id: 'empresa-1',
          conta_receber_id: 'c1',
          etapa: 'lembrete',
          canal: 'whatsapp',
          status: 'falha',
          mensagem_erro: 'Instância desconectada',
          created_at: '2026-12-11T09:30:00Z',
          contas_receber: { clientes: { nome: 'Cliente C' } },
        },
      ],
      isLoading: false,
      isError: false,
    };

    render(<ReguaStatusPanel />);

    expect(screen.getByText(/Lembrete · whatsapp/)).toBeInTheDocument();
    expect(screen.getByText(/Cliente C/)).toBeInTheDocument();
    expect(screen.getByText('Instância desconectada')).toBeInTheDocument();
    expect(screen.getByText('Falhou')).toBeInTheDocument();
  });

  it('explica o vazio de cada bloco em vez de sumir com o painel', () => {
    render(<ReguaStatusPanel />);

    expect(screen.getByText('Nenhum título na régua ainda.')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma conta vencida.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum disparo registrado.')).toBeInTheDocument();
  });

  it('mostra erro de consulta sem quebrar os outros blocos', () => {
    dados.status = { data: [], isLoading: false, isError: true };
    dados.vencidas = { data: [], isLoading: false, isError: false };
    dados.execucoes = { data: [], isLoading: false, isError: true };

    render(<ReguaStatusPanel />);

    expect(screen.getByText('Não foi possível carregar o status da régua.')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma conta vencida.')).toBeInTheDocument();
    expect(screen.getByText('Não foi possível carregar os disparos da régua.')).toBeInTheDocument();
  });
});
