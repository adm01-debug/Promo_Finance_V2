import { describe, expect, it } from 'vitest';
import {
  confirmacaoBackfillValida,
  confirmacaoDropValida,
  descreverLogManutencao,
  linhasRelevantesBackfill,
  linhasRemovidasLimpeza,
  mensagemDeErro,
  resumirBackfill,
  resumirPreviewParticoes,
  retencaoMesesValida,
  type LinhaBackfill,
  type LogManutencao,
} from '../manutencao-banco';

describe('confirmações', () => {
  it('drop exige o nome exato da tabela (ignora espaços nas pontas)', () => {
    expect(confirmacaoDropValida('audit_logs', 'audit_logs')).toBe(true);
    expect(confirmacaoDropValida('audit_logs', ' audit_logs ')).toBe(true);
    expect(confirmacaoDropValida('audit_logs', 'AUDIT_LOGS')).toBe(false);
    expect(confirmacaoDropValida('audit_logs', '')).toBe(false);
    expect(confirmacaoDropValida('', '')).toBe(false);
  });

  it('backfill exige APLICAR em maiúsculas', () => {
    expect(confirmacaoBackfillValida('APLICAR')).toBe(true);
    expect(confirmacaoBackfillValida('aplicar')).toBe(false);
    expect(confirmacaoBackfillValida('')).toBe(false);
  });

  it('retenção em meses: inteiro de 1 a 240', () => {
    expect(retencaoMesesValida(12)).toBe(true);
    expect(retencaoMesesValida(0)).toBe(false);
    expect(retencaoMesesValida(1.5)).toBe(false);
    expect(retencaoMesesValida(241)).toBe(false);
    expect(retencaoMesesValida(Number.NaN)).toBe(false);
  });
});

describe('resumirPreviewParticoes', () => {
  it('soma só o que será removido', () => {
    const r = resumirPreviewParticoes([
      {
        particao: 'a_2024_01',
        limite_superior: '2024-02-01',
        tamanho_bytes: 1000,
        sera_removida: true,
      },
      {
        particao: 'a_2024_02',
        limite_superior: '2024-03-01',
        tamanho_bytes: 500,
        sera_removida: true,
      },
      {
        particao: 'a_2026_12',
        limite_superior: '2027-01-01',
        tamanho_bytes: 9000,
        sera_removida: false,
      },
    ]);
    expect(r).toEqual({ total: 3, removiveis: 2, mantidas: 1, bytesLiberados: 1500 });
    expect(resumirPreviewParticoes([])).toEqual({
      total: 0,
      removiveis: 0,
      mantidas: 0,
      bytesLiberados: 0,
    });
  });
});

describe('backfill', () => {
  const linhas: LinhaBackfill[] = [
    { tabela: 'contas_pagar', estrategia: 'empresa_unica', registros_ajustados: 5, pendentes: 0 },
    {
      tabela: 'boletos',
      estrategia: 'skip:multiplas_empresas',
      registros_ajustados: 0,
      pendentes: 3,
    },
    {
      tabela: 'darfs',
      estrategia: 'skip:multiplas_empresas',
      registros_ajustados: 0,
      pendentes: 0,
    },
    { tabela: 'clientes', estrategia: 'fk:x', registros_ajustados: 2, pendentes: 3 },
  ];

  it('resume o relatório', () => {
    expect(resumirBackfill(linhas)).toEqual({
      tabelasAnalisadas: 4,
      registrosAjustaveis: 7,
      pendentes: 6,
      puladasMultiplasEmpresas: 2,
      tabelasComPendencia: ['boletos', 'clientes'],
    });
  });

  it('mostra só linhas relevantes, pendentes primeiro', () => {
    expect(linhasRelevantesBackfill(linhas).map((l) => l.tabela)).toEqual([
      'boletos',
      'clientes',
      'contas_pagar',
    ]);
    expect(linhasRelevantesBackfill([])).toEqual([]);
  });
});

describe('logs de manutenção', () => {
  const base: LogManutencao = {
    id: '1',
    job_name: 'daily_cleanup',
    executed_at: '2026-12-09T06:00:00Z',
    duration_ms: 10,
    success: true,
    error_message: null,
    result: { tokens_deleted: 4, login_attempts_deleted: 6 },
  };

  it('soma as linhas removidas pela limpeza', () => {
    expect(linhasRemovidasLimpeza(base.result)).toBe(10);
    expect(linhasRemovidasLimpeza({ tokens_deleted: 3 })).toBe(3);
    expect(linhasRemovidasLimpeza({})).toBeNull();
    expect(linhasRemovidasLimpeza(null)).toBeNull();
  });

  it('descreve cada tipo de job e a falha', () => {
    expect(descreverLogManutencao(base)).toBe('10 linha(s) removida(s)');
    expect(descreverLogManutencao({ ...base, result: null })).toBe('Concluída');
    expect(descreverLogManutencao({ ...base, success: false, error_message: 'falhou X' })).toBe(
      'falhou X'
    );
    expect(
      descreverLogManutencao({
        ...base,
        job_name: 'admin_drop_old_partitions',
        result: { table: 'logs', dropped_count: 2 },
      })
    ).toBe('2 partição(ões) removida(s) de logs');
    expect(
      descreverLogManutencao({
        ...base,
        job_name: 'admin_backfill_empresa_id',
        result: {
          tabelas: [{ tabela: 'a', estrategia: 'x', registros_ajustados: 3, pendentes: 0 }],
        },
      })
    ).toBe('3 registro(s) ajustado(s)');
  });
});

describe('mensagemDeErro', () => {
  it('lê Error, objeto { message } e cai no padrão', () => {
    expect(mensagemDeErro(new Error('a'))).toBe('a');
    expect(mensagemDeErro({ message: 'b' })).toBe('b');
    expect(mensagemDeErro(null, 'padrão')).toBe('padrão');
    expect(mensagemDeErro({ message: '' }, 'padrão')).toBe('padrão');
  });
});
