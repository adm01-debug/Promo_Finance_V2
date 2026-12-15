/**
 * Painéis de observabilidade do banco: baseline do pg_stat_statements, métricas
 * de RPC e exceções de índices. Os hooks são simulados; a regra de negócio
 * (percentis, regressões, validação) é coberta em lib/__tests__.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { BaselineQueriesPanel } from '../BaselineQueriesPanel';
import { IndicesExcecoesPanel } from '../IndicesExcecoesPanel';
import { RpcMetricsPanel } from '../RpcMetricsPanel';

const mocks = vi.hoisted(() => {
  const consulta = (data: unknown, extra: Record<string, unknown> = {}) => ({
    data,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
    ...extra,
  });
  return {
    consulta,
    capturar: { mutate: vi.fn(), isPending: false },
    comparar: {
      mutate: vi.fn(),
      isPending: false,
      isError: false,
      isSuccess: false,
      data: undefined as unknown,
      error: null as Error | null,
    },
    executar: { mutate: vi.fn(), isPending: false },
    registrar: { mutate: vi.fn(), isPending: false },
    baselines: consulta([]) as ReturnType<typeof consulta>,
    metricas: consulta({ metricas: [], truncado: false }) as ReturnType<typeof consulta>,
    gate: consulta([]) as ReturnType<typeof consulta>,
    excecoes: consulta([]) as ReturnType<typeof consulta>,
  };
});

vi.mock('@/hooks/useObservabilidadeBanco', () => ({
  useBaselinesPgss: () => mocks.baselines,
  useCapturarBaseline: () => mocks.capturar,
  useCompararBaseline: () => mocks.comparar,
  useMetricasRpc: () => mocks.metricas,
  useExecutarRpc: () => mocks.executar,
  useGateIndices: () => mocks.gate,
  useExcecoesIndices: () => mocks.excecoes,
  useRegistrarExcecaoIndice: () => mocks.registrar,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.baselines = mocks.consulta([]);
  mocks.metricas = mocks.consulta({ metricas: [], truncado: false });
  mocks.gate = mocks.consulta([]);
  mocks.excecoes = mocks.consulta([]);
  Object.assign(mocks.comparar, {
    isPending: false,
    isError: false,
    isSuccess: false,
    data: undefined,
    error: null,
  });
});

describe('BaselineQueriesPanel', () => {
  it('mostra estado vazio sem baselines', () => {
    render(<BaselineQueriesPanel />);
    expect(screen.getByText(/Nenhuma baseline capturada ainda/)).toBeInTheDocument();
  });

  it('valida o rótulo antes de capturar', () => {
    render(<BaselineQueriesPanel />);
    fireEvent.change(screen.getByLabelText('Rótulo da baseline'), { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('button', { name: 'Capturar baseline' }));
    expect(screen.getByText(/pelo menos 3 caracteres/)).toBeInTheDocument();
    expect(mocks.capturar.mutate).not.toHaveBeenCalled();
  });

  it('captura com o rótulo aparado', () => {
    render(<BaselineQueriesPanel />);
    fireEvent.change(screen.getByLabelText('Rótulo da baseline'), {
      target: { value: '  antes-do-deploy ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Capturar baseline' }));
    expect(mocks.capturar.mutate).toHaveBeenCalledWith('antes-do-deploy', expect.any(Object));
  });

  it('lista baselines e compara a escolhida com o estado atual', () => {
    mocks.baselines = mocks.consulta([
      { label: 'antes-do-deploy', captured_at: '2026-12-08T10:00:00Z', linhas: 1234 },
    ]);
    render(<BaselineQueriesPanel />);
    expect(screen.getByText('antes-do-deploy')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /Comparar baseline antes-do-deploy com o estado atual/ })
    );
    expect(mocks.comparar.mutate).toHaveBeenCalledWith('antes-do-deploy');
  });

  it('exibe as regressões ordenadas pelo impacto', () => {
    mocks.baselines = mocks.consulta([
      { label: 'b1', captured_at: '2026-12-08T10:00:00Z', linhas: 10 },
    ]);
    Object.assign(mocks.comparar, {
      isSuccess: true,
      data: [
        {
          queryid: 1,
          query: 'SELECT quente FROM a',
          baseline_calls: 100,
          current_calls: 1000,
          calls_delta: 900,
          baseline_mean_ms: 10,
          current_mean_ms: 20,
          mean_delta_pct: 100,
          baseline_total_ms: 1000,
          current_total_ms: 20000,
        },
        {
          queryid: 2,
          query: 'SELECT estavel FROM b',
          baseline_calls: 100,
          current_calls: 100,
          calls_delta: 0,
          baseline_mean_ms: 10,
          current_mean_ms: 10,
          mean_delta_pct: 0,
          baseline_total_ms: 1000,
          current_total_ms: 1000,
        },
      ],
    });
    render(<BaselineQueriesPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Comparar baseline b1/ }));
    expect(screen.getByText(/SELECT quente FROM a/)).toBeInTheDocument();
    expect(screen.queryByText(/SELECT estavel FROM b/)).not.toBeInTheDocument();
    expect(screen.getByText(/\+100% no tempo médio/)).toBeInTheDocument();
  });

  it('mostra o erro da comparação', () => {
    Object.assign(mocks.comparar, { isError: true, error: new Error('permission denied') });
    render(<BaselineQueriesPanel />);
    expect(screen.getByText(/permission denied/)).toBeInTheDocument();
  });
});

describe('RpcMetricsPanel', () => {
  it('mostra estado vazio sem chamadas', () => {
    render(<RpcMetricsPanel />);
    expect(screen.getByText(/Nenhuma chamada registrada nesta janela/)).toBeInTheDocument();
  });

  it('resume por função com p50/p95, taxa de erro e últimas falhas', () => {
    const agora = Date.now();
    const iso = (min: number) => new Date(agora - min * 60_000).toISOString();
    mocks.metricas = mocks.consulta({
      truncado: false,
      metricas: [
        {
          function_name: 'capture_slow_queries',
          duration_ms: 100,
          success: true,
          error_sqlstate: null,
          error_message: null,
          called_at: iso(10),
        },
        {
          function_name: 'capture_slow_queries',
          duration_ms: 300,
          success: true,
          error_sqlstate: null,
          error_message: null,
          called_at: iso(20),
        },
        {
          function_name: 'capture_slow_queries',
          duration_ms: 5,
          success: false,
          error_sqlstate: '57014',
          error_message: 'statement timeout',
          called_at: iso(30),
        },
      ],
    });
    render(<RpcMetricsPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'capture_slow_queries' }));
    expect(screen.getByText('200 ms')).toBeInTheDocument(); // p50
    expect(screen.getAllByText('33,3%').length).toBeGreaterThan(0); // taxa de erro
    expect(screen.getByText(/statement timeout/)).toBeInTheDocument();
  });

  it('executa a função escolhida da lista permitida', () => {
    render(<RpcMetricsPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Executar agora/ }));
    expect(mocks.executar.mutate).toHaveBeenCalledWith('monitor_table_bloat');
  });

  it('avisa quando a janela é parcial', () => {
    mocks.metricas = mocks.consulta({
      truncado: true,
      metricas: [
        {
          function_name: 'f',
          duration_ms: 1,
          success: true,
          error_sqlstate: null,
          error_message: null,
          called_at: new Date().toISOString(),
        },
      ],
    });
    render(<RpcMetricsPanel />);
    expect(screen.getByText(/Janela parcial/)).toBeInTheDocument();
  });
});

describe('IndicesExcecoesPanel', () => {
  it('mostra vazio para gate e exceções', () => {
    render(<IndicesExcecoesPanel />);
    expect(screen.getByText(/Nenhum índice ocioso pendente/)).toBeInTheDocument();
    expect(screen.getByText('Nenhuma exceção registrada.')).toBeInTheDocument();
  });

  it('lista índices ociosos e preenche o formulário ao justificar', () => {
    mocks.gate = mocks.consulta([
      { tabela: 'lancamentos', indice: 'idx_lanc_x', dias_observados: 45, tamanho_kb: 2048 },
    ]);
    render(<IndicesExcecoesPanel />);
    expect(screen.getByText('2,0 MB', { selector: 'td' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Justificar o índice idx_lanc_x' }));
    expect(screen.getByLabelText('Índice')).toHaveValue('idx_lanc_x');
  });

  it('bloqueia o envio com campos inválidos', () => {
    render(<IndicesExcecoesPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Registrar exceção' }));
    expect(screen.getByText(/Nome de índice inválido/)).toBeInTheDocument();
    expect(screen.getByText(/Informe o motivo/)).toBeInTheDocument();
    expect(screen.getByText(/Explique a justificativa/)).toBeInTheDocument();
    expect(mocks.registrar.mutate).not.toHaveBeenCalled();
  });

  it('registra a exceção com os dados aparados', () => {
    render(<IndicesExcecoesPanel />);
    fireEvent.change(screen.getByLabelText('Índice'), { target: { value: ' idx_lanc_x ' } });
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Uso sazonal' } });
    fireEvent.change(screen.getByLabelText('Justificativa'), {
      target: { value: 'Consultado só no fechamento anual.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar exceção' }));
    expect(mocks.registrar.mutate).toHaveBeenCalledWith(
      {
        index_name: 'idx_lanc_x',
        motivo: 'Uso sazonal',
        justificativa: 'Consultado só no fechamento anual.',
      },
      expect.any(Object)
    );
  });

  it('lista as exceções existentes', () => {
    mocks.excecoes = mocks.consulta([
      {
        id: 'e1',
        index_name: 'idx_antigo',
        motivo: 'Contingência',
        justificativa: 'Usado em rotina de recuperação.',
        created_at: '2026-12-01T12:00:00Z',
      },
    ]);
    render(<IndicesExcecoesPanel />);
    expect(screen.getByText('idx_antigo')).toBeInTheDocument();
    expect(screen.getByText('Contingência')).toBeInTheDocument();
  });

  it('mostra falha do gate', () => {
    mocks.gate = mocks.consulta(undefined, { error: new Error('sem permissão') });
    render(<IndicesExcecoesPanel />);
    expect(screen.getByText(/sem permissão/)).toBeInTheDocument();
  });
});
