import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * O executor automático (`executar-regua-cobranca`) grava em
 * `execucoes_regua_cobranca` e obedece `regua_cobranca.auto_executar`. O painel
 * só lia as tabelas legadas (`fila_cobrancas`/`execucoes_cobranca`), então o
 * operador via "Nenhum disparo registrado" mesmo com a régua enviando.
 */
const estado = vi.hoisted(() => ({
  execucoesRegua: [] as Array<Record<string, unknown>>,
  reguas: [] as Array<Record<string, unknown>>,
  fila: [] as Array<Record<string, unknown>>,
  execucoes: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ currentEmpresaId: 'e1' }),
}));

vi.mock('@/hooks/useViews', () => ({
  useMetricasCobranca: () => ({ data: [] }),
}));

vi.mock('@/hooks/useReguaCobranca', () => ({
  useFilaCobrancas: () => ({ data: estado.fila, isLoading: false }),
  useExecucoesCobranca: () => ({ data: estado.execucoes, isLoading: false }),
  useExecucoesReguaCobranca: () => ({ data: estado.execucoesRegua, isLoading: false }),
  useReguaCobranca: () => ({ data: estado.reguas, isLoading: false }),
  useProcessarRegua: () => ({ mutate: vi.fn(), isPending: false }),
  useProcessarFila: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { FilaCobrancasPanel } from '../FilaCobrancasPanel';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

const abrirLog = () => {
  render(<FilaCobrancasPanel />, { wrapper });
  // Radix Tabs ativa no mousedown, não no click.
  const aba = screen.getByRole('tab', { name: /Log de Disparos/i });
  fireEvent.mouseDown(aba);
  fireEvent.click(aba);
};

beforeEach(() => {
  estado.execucoesRegua = [];
  estado.reguas = [{ id: 'r1', nome: 'Régua Padrão', ativo: true, auto_executar: false }];
  estado.fila = [];
  estado.execucoes = [];
});

describe('FilaCobrancasPanel — log da régua automática', () => {
  it('avisa quando a régua está ativa mas sem auto_executar', () => {
    render(<FilaCobrancasPanel />, { wrapper });
    expect(screen.getByText('Cobrança automática desligada')).toBeInTheDocument();
  });

  it('não avisa quando existe régua ativa com auto_executar ligado', () => {
    estado.reguas = [{ id: 'r1', nome: 'Régua Padrão', ativo: true, auto_executar: true }];
    render(<FilaCobrancasPanel />, { wrapper });
    expect(screen.queryByText('Cobrança automática desligada')).not.toBeInTheDocument();
  });

  it('lista os disparos gravados em execucoes_regua_cobranca', () => {
    estado.reguas = [{ id: 'r1', nome: 'Régua Padrão', ativo: true, auto_executar: true }];
    estado.execucoesRegua = [
      {
        id: 'x1',
        empresa_id: 'e1',
        conta_receber_id: 'c1',
        etapa: 'lembrete',
        canal: 'email',
        status: 'sucesso',
        mensagem_erro: null,
        created_at: '2026-12-14T10:00:00Z',
        contas_receber: { clientes: { nome: 'ACME LTDA' } },
      },
      {
        id: 'x2',
        empresa_id: 'e1',
        conta_receber_id: 'c2',
        etapa: 'cobranca',
        canal: 'whatsapp',
        status: 'falha',
        mensagem_erro: 'SMTP recusou',
        created_at: '2026-12-14T10:05:00Z',
        contas_receber: null,
      },
    ];
    abrirLog();
    expect(screen.getByText('ACME LTDA')).toBeInTheDocument();
    expect(screen.getByText(/SMTP recusou/)).toBeInTheDocument();
    expect(screen.getByText('sucesso')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum disparo da régua automática.')).not.toBeInTheDocument();
  });

  it('mantém o histórico da fila manual visível abaixo do log da régua', () => {
    estado.reguas = [{ id: 'r1', nome: 'Régua Padrão', ativo: true, auto_executar: true }];
    estado.execucoes = [
      {
        id: 'm1',
        etapa: 'cobranca',
        canal: 'email',
        destinatario: 'cli@acme.com',
        status: 'enviado',
        cliente_nome: 'BETA ME',
        provider: 'resend',
        created_at: '2026-07-28T10:00:00Z',
      },
    ];
    abrirLog();
    expect(screen.getByText('Fila manual (histórico)')).toBeInTheDocument();
    expect(screen.getByText('BETA ME')).toBeInTheDocument();
  });

  it('explica o vazio apontando a automação desligada', () => {
    abrirLog();
    expect(
      screen.getByText(
        /Nenhum disparo da régua automática — a cobrança automática está desligada\./
      )
    ).toBeInTheDocument();
  });
});
