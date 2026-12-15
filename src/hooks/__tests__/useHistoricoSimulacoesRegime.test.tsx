import { beforeEach, describe, expect, it, vi } from 'vitest';
import { persistirSimulacaoRegime } from '../useHistoricoSimulacoesRegime';
import {
  STATUS_SIMULACAO,
  TIPO_SIMULACAO_REGIMES,
  calcularHashInputs,
  normalizarInputs,
} from '@/lib/tributario/simulacoes-historico';
import { VERSAO_MOTOR_TRIBUTARIO } from '@/lib/tributario/versao';

const filtros: Array<[string, string, unknown]> = [];
let linhaExistente: Record<string, unknown> | null = null;
const insertMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => {
  const consulta = {
    eq: (c: string, v: unknown) => (filtros.push(['eq', c, v]), consulta),
    neq: (c: string, v: unknown) => (filtros.push(['neq', c, v]), consulta),
    order: () => consulta,
    limit: () => consulta,
    maybeSingle: () => Promise.resolve({ data: linhaExistente, error: null }),
  };
  return {
    supabase: {
      from: () => ({
        select: () => consulta,
        insert: (linha: Record<string, unknown>) => {
          insertMock(linha);
          return {
            select: () => ({
              single: () =>
                Promise.resolve({
                  data: {
                    ...linha,
                    id: 'nova-id',
                    created_at: '2026-06-10T00:00:00Z',
                    updated_at: '2026-06-10T00:00:00Z',
                  },
                  error: null,
                }),
            }),
          };
        },
      }),
    },
  };
});

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, currentEmpresaId: 'emp-1' }),
}));

const inputs = normalizarInputs(
  {
    faturamentoAnual: 1_200_000,
    margemLucro: 15,
    percentualServicos: 40,
    folhaAnual: 240_000,
  },
  { anoReferencia: 2026, mesReferencia: 6, regimeAtual: null }
);

describe('persistirSimulacaoRegime', () => {
  beforeEach(() => {
    filtros.length = 0;
    linhaExistente = null;
    insertMock.mockClear();
  });

  it('grava nova linha quando não há execução idêntica', async () => {
    const r = await persistirSimulacaoRegime({ empresaId: 'emp-1', userId: 'u1', inputs });
    expect(r).toMatchObject({ id: 'nova-id', criada: true });
    expect(insertMock).toHaveBeenCalledTimes(1);
    const linha = insertMock.mock.calls[0][0];
    expect(linha).toMatchObject({
      empresa_id: 'emp-1',
      hash_inputs: calcularHashInputs(inputs),
      executada_por: 'u1',
      versao_motor: VERSAO_MOTOR_TRIBUTARIO,
    });
  });

  it('deduplica por empresa + tipo + hash + versão do motor, ignorando excluídas', async () => {
    linhaExistente = {
      id: 'ja-existe',
      regime_recomendado: 'SIMPLES',
      resultado_simples: null,
      resultado_presumido: null,
      resultado_real: null,
      resultado: null,
      inputs: {},
    };
    const r = await persistirSimulacaoRegime({ empresaId: 'emp-1', userId: 'u1', inputs });
    expect(r).toMatchObject({
      id: 'ja-existe',
      criada: false,
      regimeRecomendado: 'simples_nacional',
    });
    expect(insertMock).not.toHaveBeenCalled();
    expect(filtros).toEqual(
      expect.arrayContaining([
        ['eq', 'empresa_id', 'emp-1'],
        ['eq', 'tipo', TIPO_SIMULACAO_REGIMES],
        ['eq', 'hash_inputs', calcularHashInputs(inputs)],
        ['eq', 'versao_motor', VERSAO_MOTOR_TRIBUTARIO],
        ['neq', 'status', STATUS_SIMULACAO.excluida],
      ])
    );
  });
});
